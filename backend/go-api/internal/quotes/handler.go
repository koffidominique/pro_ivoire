package quotes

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

type QuoteItemInput struct {
	ItemType     string  `json:"item_type"`
	Label        string  `json:"label"`
	Quantity     float64 `json:"quantity"`
	UnitPriceXOF int64   `json:"unit_price_xof"`
}

type CreateQuoteRequest struct {
	LaborXOF                 int64            `json:"labor_xof"`
	MaterialsXOF             int64            `json:"materials_xof"`
	TravelXOF                int64            `json:"travel_xof"`
	OtherFeesXOF             int64            `json:"other_fees_xof"`
	EstimatedDurationMinutes int              `json:"estimated_duration_minutes"`
	TermsNotes               string           `json:"terms_notes"`
	Items                    []QuoteItemInput `json:"items"`
}

func (h *Handler) CreateQuote(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		platform.WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentification requise.")
		return
	}
	interventionID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_ID", "Identifiant invalide.")
		return
	}
	var req CreateQuoteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_JSON", "Requête devis invalide.")
		return
	}
	if req.LaborXOF < 0 || req.MaterialsXOF < 0 || req.TravelXOF < 0 || req.OtherFeesXOF < 0 || req.EstimatedDurationMinutes <= 0 {
		platform.WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Les montants doivent être positifs et la durée valide.")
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

	var proID uuid.UUID
	err = tx.QueryRow(r.Context(), `
		SELECT pp.id FROM public.interventions i
		JOIN public.professional_profiles pp ON pp.id = i.professional_id
		WHERE i.id = $1 AND pp.user_id = $2
	`, interventionID, user.ID).Scan(&proID)
	if err != nil {
		platform.WriteError(w, http.StatusForbidden, "FORBIDDEN", "Vous n'êtes pas le professionnel affecté.")
		return
	}

	// Marquer les anciens devis en attente comme SUPERSEDED (immutabilité des devis acceptés)
	_, _ = tx.Exec(r.Context(), `
		UPDATE public.intervention_quotes SET status = 'SUPERSEDED'
		WHERE intervention_id = $1 AND status = 'PENDING'
	`, interventionID)

	var nextVer int
	_ = tx.QueryRow(r.Context(), `
		SELECT COALESCE(MAX(version_number), 0) + 1 FROM public.intervention_quotes WHERE intervention_id = $1
	`, interventionID).Scan(&nextVer)

	var quoteID uuid.UUID
	var totalXOF int64
	err = tx.QueryRow(r.Context(), `
		INSERT INTO public.intervention_quotes (
			intervention_id, professional_id, version_number,
			labor_xof, materials_xof, travel_xof, other_fees_xof,
			estimated_duration_minutes, terms_notes, status
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING')
		RETURNING id, total_xof
	`, interventionID, proID, nextVer, req.LaborXOF, req.MaterialsXOF, req.TravelXOF, req.OtherFeesXOF, req.EstimatedDurationMinutes, req.TermsNotes).Scan(&quoteID, &totalXOF)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "QUOTE_CREATE_FAILED", "Échec création du devis.")
		return
	}

	_, _ = tx.Exec(r.Context(), `UPDATE public.interventions SET status = 'QUOTE_PENDING', updated_at = now() WHERE id = $1`, interventionID)

	if err := tx.Commit(r.Context()); err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "COMMIT_FAILED", "Erreur validation devis.")
		return
	}

	platform.WriteJSON(w, http.StatusCreated, map[string]any{
		"quote_id":       quoteID,
		"version_number": nextVer,
		"total_xof":      totalXOF,
		"status":         "PENDING",
	})
}

func (h *Handler) AcceptQuote(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		platform.WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentification requise.")
		return
	}
	quoteID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_ID", "Identifiant invalide.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}

	var interventionID uuid.UUID
	var totalXOF int64
	err = h.db.QueryRow(r.Context(), `
		UPDATE public.intervention_quotes q
		SET status = 'ACCEPTED', responded_at = now(), responded_by = $2
		FROM public.interventions i
		WHERE q.id = $1 AND q.intervention_id = i.id AND i.client_id = $2 AND q.status = 'PENDING'
		RETURNING q.intervention_id, q.total_xof
	`, quoteID, user.ID).Scan(&interventionID, &totalXOF)
	if err != nil {
		platform.WriteError(w, http.StatusForbidden, "QUOTE_ACCEPT_FAILED", "Impossible d'accepter ce devis.")
		return
	}

	_, _ = h.db.Exec(r.Context(), `
		UPDATE public.interventions SET status = 'QUOTE_ACCEPTED', final_amount_xof = $1, updated_at = now() WHERE id = $2
	`, totalXOF, interventionID)

	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"quote_id":  quoteID,
		"status":    "ACCEPTED",
		"total_xof": totalXOF,
	})
}

func (h *Handler) RejectQuote(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		platform.WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentification requise.")
		return
	}
	quoteID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_ID", "Identifiant invalide.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}

	var interventionID uuid.UUID
	err = h.db.QueryRow(r.Context(), `
		UPDATE public.intervention_quotes q
		SET status = 'REJECTED', responded_at = now(), responded_by = $2
		FROM public.interventions i
		WHERE q.id = $1 AND q.intervention_id = i.id AND i.client_id = $2 AND q.status = 'PENDING'
		RETURNING q.intervention_id
	`, quoteID, user.ID).Scan(&interventionID)
	if err != nil {
		platform.WriteError(w, http.StatusForbidden, "QUOTE_REJECT_FAILED", "Impossible de rejeter ce devis.")
		return
	}

	_, _ = h.db.Exec(r.Context(), `
		UPDATE public.interventions SET status = 'QUOTE_REJECTED', updated_at = now() WHERE id = $1
	`, interventionID)

	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"quote_id":  quoteID,
		"status":    "REJECTED",
	})
}
