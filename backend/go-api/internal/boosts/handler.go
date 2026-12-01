package boosts

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ivoirepro/services-ci/backend/go-api/internal/auth"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/platform"
)

type Handler struct {
	db *pgxpool.Pool
}

func NewHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

type CreateBoostOrderRequest struct {
	PlanID           uuid.UUID   `json:"plan_id"`
	TargetCommuneIDs []uuid.UUID `json:"target_commune_ids"`
}

// CreateOrder crée une commande de boost en attente de paiement espèces (jamais auto-activée)
func (h *Handler) CreateOrder(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		platform.WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentification requise.")
		return
	}
	var req CreateBoostOrderRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_JSON", "Corps invalide.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}

	var proID uuid.UUID
	var verStatus string
	var isSuspended bool
	err := h.db.QueryRow(r.Context(), `
		SELECT pp.id, pp.verification_status::text, pr.is_suspended
		FROM public.professional_profiles pp
		JOIN public.profiles pr ON pr.id = pp.user_id
		WHERE pp.user_id = $1
	`, user.ID).Scan(&proID, &verStatus, &isSuspended)
	if err != nil || verStatus != "APPROVED" || isSuspended {
		platform.WriteError(w, http.StatusForbidden, "NOT_ELIGIBLE", "Seuls les professionnels approuvés et actifs peuvent commander une formule Boost.")
		return
	}

	var priceXOF int64
	var durationDays, maxZones int
	err = h.db.QueryRow(r.Context(), `
		SELECT price_xof, duration_days, max_zones FROM public.boost_plans WHERE id = $1 AND is_active = true
	`, req.PlanID).Scan(&priceXOF, &durationDays, &maxZones)
	if err != nil {
		platform.WriteError(w, http.StatusNotFound, "PLAN_NOT_FOUND", "Formule Boost introuvable.")
		return
	}
	if len(req.TargetCommuneIDs) > maxZones {
		platform.WriteError(w, http.StatusBadRequest, "TOO_MANY_ZONES", "Le nombre de communes dépasse la formule choisie.")
		return
	}

	ref := "BST-" + uuid.New().String()[:8]
	var orderID uuid.UUID
	err = h.db.QueryRow(r.Context(), `
		INSERT INTO public.boost_orders (order_reference, professional_id, plan_id, price_xof_snapshot, duration_days_snapshot, target_commune_ids, status)
		VALUES ($1, $2, $3, $4, $5, $6, 'PENDING_PAYMENT')
		RETURNING id
	`, ref, proID, req.PlanID, priceXOF, durationDays, req.TargetCommuneIDs).Scan(&orderID)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "ORDER_FAILED", "Échec création commande boost.")
		return
	}

	platform.WriteJSON(w, http.StatusCreated, map[string]any{
		"order_id":        orderID,
		"order_reference": ref,
		"price_xof":       priceXOF,
		"duration_days":   durationDays,
		"status":          "PENDING_PAYMENT",
	})
}

// ValidateAndActivate exige une vérification préalable d'encaissement espèces (Règle 23.8)
func (h *Handler) ValidateAndActivate(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok || (!user.HasRole("SUPER_ADMIN") && !user.HasRole("ADMIN")) {
		platform.WriteError(w, http.StatusForbidden, "FORBIDDEN", "Validation réservée au SuperAdmin/Admin.")
		return
	}
	orderID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_ID", "Identifiant invalide.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "TX_ERROR", "Erreur transaction.")
		return
	}
	defer tx.Rollback(r.Context())

	var proID, planID uuid.UUID
	var durationDays, visRank int
	var status string
	err = tx.QueryRow(r.Context(), `
		SELECT bo.professional_id, bo.plan_id, bo.duration_days_snapshot, bp.visibility_rank, bo.status::text
		FROM public.boost_orders bo
		JOIN public.boost_plans bp ON bp.id = bo.plan_id
		WHERE bo.id = $1 FOR UPDATE
	`, orderID).Scan(&proID, &planID, &durationDays, &visRank, &status)
	if err != nil {
		platform.WriteError(w, http.StatusNotFound, "NOT_FOUND", "Commande boost introuvable.")
		return
	}
	if status != "CASH_RECORDED" && status != "VERIFIED" {
		platform.WriteError(w, http.StatusConflict, "PAYMENT_REQUIRED", "Impossible d'activer un boost sans enregistrement d'encaissement espèces.")
		return
	}

	_, err = tx.Exec(r.Context(), `UPDATE public.boost_orders SET status = 'ACTIVE', updated_at = now() WHERE id = $1`, orderID)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "UPDATE_FAILED", "Échec mise à jour commande.")
		return
	}

	_, err = tx.Exec(r.Context(), `
		INSERT INTO public.boost_subscriptions (boost_order_id, professional_id, plan_id, visibility_rank, starts_at, ends_at, is_active)
		VALUES ($1, $2, $3, $4, now(), now() + make_interval(days => $5), true)
	`, orderID, proID, planID, visRank, durationDays)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "ACTIVATE_FAILED", "Échec activation abonnement boost.")
		return
	}

	_, _ = tx.Exec(r.Context(), `
		INSERT INTO public.admin_audit_logs (actor_id, actor_role, action, entity_type, entity_id, after_state)
		VALUES ($1, 'SUPER_ADMIN', 'BOOST_ACTIVATED', 'boost_orders', $2, '{"status":"ACTIVE"}'::jsonb)
	`, user.ID, orderID.String())

	if err := tx.Commit(r.Context()); err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "COMMIT_FAILED", "Échec validation.")
		return
	}

	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"order_id": orderID,
		"status":   "ACTIVE",
	})
}
