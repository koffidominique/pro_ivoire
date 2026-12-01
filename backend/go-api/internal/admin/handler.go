package admin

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

type VerifyProRequest struct {
	Action string `json:"action"` // APPROVE | REJECT | REQUEST_INFO | SUSPEND | REACTIVATE
	Reason string `json:"reason"`
}

func (h *Handler) VerifyProfessional(w http.ResponseWriter, r *http.Request) {
	actor, ok := auth.UserFromContext(r.Context())
	if !ok || (!actor.HasRole("SUPER_ADMIN") && !actor.HasRole("ADMIN")) {
		platform.WriteError(w, http.StatusForbidden, "FORBIDDEN", "Droits administrateur requis.")
		return
	}
	proID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_ID", "Identifiant professionnel invalide.")
		return
	}
	var req VerifyProRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_JSON", "Corps invalide.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}

	var targetStatus string
	switch req.Action {
	case "APPROVE", "REACTIVATE":
		targetStatus = "APPROVED"
	case "REJECT":
		targetStatus = "REJECTED"
	case "REQUEST_INFO":
		targetStatus = "UNDER_REVIEW"
	case "SUSPEND":
		targetStatus = "SUSPENDED"
	default:
		platform.WriteError(w, http.StatusBadRequest, "INVALID_ACTION", "Action de validation non reconnue.")
		return
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "TX_ERROR", "Erreur transactionnelle.")
		return
	}
	defer tx.Rollback(r.Context())

	var prevStatus string
	var userID uuid.UUID
	err = tx.QueryRow(r.Context(), `
		SELECT verification_status::text, user_id FROM public.professional_profiles WHERE id = $1 FOR UPDATE
	`, proID).Scan(&prevStatus, &userID)
	if err != nil {
		platform.WriteError(w, http.StatusNotFound, "NOT_FOUND", "Dossier professionnel introuvable.")
		return
	}

	_, err = tx.Exec(r.Context(), `
		UPDATE public.professional_profiles
		SET verification_status = $1,
		    verified_at = CASE WHEN $1 = 'APPROVED' THEN now() ELSE verified_at END,
		    verified_by = CASE WHEN $1 = 'APPROVED' THEN $2 ELSE verified_by END,
		    updated_at = now()
		WHERE id = $3
	`, targetStatus, actor.ID, proID)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "UPDATE_FAILED", "Échec mise à jour statut professionnel.")
		return
	}

	// Si suspension : pause immédiate des boosts et suspension du profil (Scénario 11)
	if targetStatus == "SUSPENDED" {
		_, _ = tx.Exec(r.Context(), `UPDATE public.profiles SET is_suspended = true, suspension_reason = $1 WHERE id = $2`, req.Reason, userID)
		_, _ = tx.Exec(r.Context(), `UPDATE public.boost_subscriptions SET paused_due_to_suspension = true WHERE professional_id = $1 AND is_active = true`, proID)
	} else if req.Action == "REACTIVATE" {
		_, _ = tx.Exec(r.Context(), `UPDATE public.profiles SET is_suspended = false, suspension_reason = NULL WHERE id = $1`, userID)
		_, _ = tx.Exec(r.Context(), `UPDATE public.boost_subscriptions SET paused_due_to_suspension = false WHERE professional_id = $1 AND is_active = true`, proID)
	}

	_, _ = tx.Exec(r.Context(), `
		INSERT INTO public.professional_verification_history (professional_id, previous_status, new_status, reason, actor_id)
		VALUES ($1, $2, $3, $4, $5)
	`, proID, prevStatus, targetStatus, req.Reason, actor.ID)

	_, _ = tx.Exec(r.Context(), `
		INSERT INTO public.admin_audit_logs (actor_id, actor_role, action, entity_type, entity_id, after_state)
		VALUES ($1, 'SUPER_ADMIN', $2, 'professional_profiles', $3, jsonb_build_object('status', $4::text, 'reason', $5::text))
	`, actor.ID, "PRO_"+req.Action, proID.String(), targetStatus, req.Reason)

	if err := tx.Commit(r.Context()); err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "COMMIT_FAILED", "Erreur validation.")
		return
	}

	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"professional_id":     proID,
		"verification_status": targetStatus,
	})
}

type SuspendUserRequest struct {
	Suspend bool   `json:"suspend"`
	Reason  string `json:"reason"`
}

func (h *Handler) ToggleUserSuspension(w http.ResponseWriter, r *http.Request) {
	actor, ok := auth.UserFromContext(r.Context())
	if !ok || (!actor.HasRole("SUPER_ADMIN") && !actor.HasRole("MODERATOR")) {
		platform.WriteError(w, http.StatusForbidden, "FORBIDDEN", "Droits administrateur/modérateur requis.")
		return
	}
	userID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_ID", "Identifiant utilisateur invalide.")
		return
	}
	var req SuspendUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_JSON", "Corps invalide.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base de données non configurée.")
		return
	}

	var reason *string
	if req.Suspend {
		reason = &req.Reason
	}

	_, err = h.db.Exec(r.Context(), `
		UPDATE public.profiles SET is_suspended = $1, suspension_reason = $2, updated_at = now() WHERE id = $3
	`, req.Suspend, reason, userID)

	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "UPDATE_FAILED", "Impossible de mettre à jour la suspension du compte.")
		return
	}

	action := "USER_REACTIVATED"
	if req.Suspend {
		action = "USER_SUSPENDED"
	}
	_, _ = h.db.Exec(r.Context(), `
		INSERT INTO public.admin_audit_logs (actor_id, actor_role, action, entity_type, entity_id, after_state)
		VALUES ($1, 'MODERATOR', $2, 'profiles', $3, jsonb_build_object('suspended', $4::boolean))
	`, actor.ID, action, userID.String(), req.Suspend)

	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"user_id":      userID,
		"is_suspended": req.Suspend,
	})
}

