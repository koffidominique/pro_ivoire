package interventions

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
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

type CreateRequest struct {
	CategoryID     uuid.UUID  `json:"category_id"`
	ServiceID      *uuid.UUID `json:"service_id,omitempty"`
	ProfessionalID *uuid.UUID `json:"professional_id,omitempty"`
	Title          string     `json:"title"`
	Description    string     `json:"description"`
	IsUrgent       bool       `json:"is_urgent"`
	CommuneID      uuid.UUID  `json:"commune_id"`
	NeighborhoodID *uuid.UUID `json:"neighborhood_id,omitempty"`
	AddressText    string     `json:"address_text"`
	Lat            float64    `json:"lat"`
	Lng            float64    `json:"lng"`
}

func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		platform.WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentification requise.")
		return
	}
	var req CreateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_JSON", "Corps de requête invalide.")
		return
	}
	if len(req.Title) < 3 || len(req.Description) < 5 || len(req.AddressText) < 3 {
		platform.WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Titre, description et adresse sont requis.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}

	ref := "INT-" + uuid.New().String()[:8]
	status := StatusSubmitted
	if req.ProfessionalID != nil {
		status = StatusOffered
	}

	var id uuid.UUID
	err := h.db.QueryRow(r.Context(), `
		INSERT INTO public.interventions (
			reference_code, client_id, professional_id, category_id, service_id,
			title, description, is_urgent, commune_id, neighborhood_id,
			address_text, location_point, status
		) VALUES (
			$1, $2, $3, $4, $5,
			$6, $7, $8, $9, $10,
			$11, ST_SetSRID(ST_MakePoint($12, $13), 4326)::geography, $14
		)
		RETURNING id
	`, ref, user.ID, req.ProfessionalID, req.CategoryID, req.ServiceID,
		req.Title, req.Description, req.IsUrgent, req.CommuneID, req.NeighborhoodID,
		req.AddressText, req.Lng, req.Lat, string(status),
	).Scan(&id)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "CREATE_FAILED", "Impossible de créer la demande d'intervention.")
		return
	}

	platform.WriteJSON(w, http.StatusCreated, map[string]any{
		"id":             id,
		"reference_code": ref,
		"status":         status,
	})
}

// Accept garantit une affectation atomique (aucune double réservation possible)
func (h *Handler) Accept(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		platform.WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentification requise.")
		return
	}
	interventionID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_ID", "Identifiant d'intervention invalide.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}

	tx, err := h.db.BeginTx(r.Context(), pgx.TxOptions{IsoLevel: pgx.Serializable})
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "TX_ERROR", "Erreur transactionnelle.")
		return
	}
	defer tx.Rollback(r.Context())

	var proID uuid.UUID
	var verStatus string
	err = tx.QueryRow(r.Context(), `
		SELECT id, verification_status::text FROM public.professional_profiles WHERE user_id = $1
	`, user.ID).Scan(&proID, &verStatus)
	if err != nil || verStatus != "APPROVED" {
		platform.WriteError(w, http.StatusForbidden, "PRO_NOT_APPROVED", "Seul un professionnel validé et actif peut accepter une mission.")
		return
	}

	var currentStatus string
	var assignedPro *uuid.UUID
	err = tx.QueryRow(r.Context(), `
		SELECT status::text, professional_id FROM public.interventions WHERE id = $1 FOR UPDATE
	`, interventionID).Scan(&currentStatus, &assignedPro)
	if err != nil {
		platform.WriteError(w, http.StatusNotFound, "NOT_FOUND", "Intervention introuvable.")
		return
	}
	if assignedPro != nil && *assignedPro != proID {
		platform.WriteError(w, http.StatusConflict, "ALREADY_ASSIGNED", "Cette mission a déjà été attribuée à un autre professionnel.")
		return
	}
	if err := ValidateTransition(Status(currentStatus), StatusAccepted); err != nil {
		platform.WriteError(w, http.StatusConflict, "INVALID_TRANSITION", err.Error())
		return
	}

	_, err = tx.Exec(r.Context(), `
		INSERT INTO public.intervention_assignments (intervention_id, professional_id, assignment_status, responded_at)
		VALUES ($1, $2, 'ACCEPTED', now())
	`, interventionID, proID)
	if err != nil {
		platform.WriteError(w, http.StatusConflict, "CONCURRENT_ASSIGNMENT", "Mission déjà acceptée.")
		return
	}

	_, err = tx.Exec(r.Context(), `
		UPDATE public.interventions SET professional_id = $1, status = 'ACCEPTED', updated_at = now() WHERE id = $2
	`, proID, interventionID)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "UPDATE_FAILED", "Échec de mise à jour.")
		return
	}

	_, _ = tx.Exec(r.Context(), `
		INSERT INTO public.intervention_status_history (intervention_id, from_status, to_status, changed_by, note)
		VALUES ($1, $2, 'ACCEPTED', $3, 'Mission acceptée atomiquement')
	`, interventionID, currentStatus, user.ID)

	if err := tx.Commit(r.Context()); err != nil {
		platform.WriteError(w, http.StatusConflict, "COMMIT_CONFLICT", "Conflit d'affectation détecté.")
		return
	}

	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"id":              interventionID,
		"professional_id": proID,
		"status":          StatusAccepted,
	})
}

func (h *Handler) Transition(target Status) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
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
		if h.db == nil {
			platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
			return
		}

		tx, err := h.db.Begin(r.Context())
		if err != nil {
			platform.WriteError(w, http.StatusInternalServerError, "TX_ERROR", "Erreur transactionnelle.")
			return
		}
		defer tx.Rollback(r.Context())

		var currentStatus string
		var clientID uuid.UUID
		var proUserID *uuid.UUID
		err = tx.QueryRow(r.Context(), `
			SELECT i.status::text, i.client_id, pp.user_id
			FROM public.interventions i
			LEFT JOIN public.professional_profiles pp ON pp.id = i.professional_id
			WHERE i.id = $1 FOR UPDATE
		`, interventionID).Scan(&currentStatus, &clientID, &proUserID)
		if err != nil {
			platform.WriteError(w, http.StatusNotFound, "NOT_FOUND", "Intervention introuvable.")
			return
		}

		authorized := user.IsStaff() || clientID == user.ID || (proUserID != nil && *proUserID == user.ID)
		if !authorized {
			platform.WriteError(w, http.StatusForbidden, "FORBIDDEN", "Vous n'êtes pas autorisé sur ce dossier.")
			return
		}

		if err := ValidateTransition(Status(currentStatus), target); err != nil {
			platform.WriteError(w, http.StatusConflict, "INVALID_TRANSITION", err.Error())
			return
		}

		_, err = tx.Exec(r.Context(), `UPDATE public.interventions SET status = $1, updated_at = now() WHERE id = $2`, string(target), interventionID)
		if err != nil {
			platform.WriteError(w, http.StatusInternalServerError, "UPDATE_FAILED", "Échec changement de statut.")
			return
		}

		// Désactiver automatiquement la session GPS à la fin de l'intervention
		if target == StatusCompletedPendingConfirmation || target == StatusCancelled || target == StatusClosed {
			_, _ = tx.Exec(r.Context(), `
				UPDATE public.location_sessions SET is_active = false, stopped_at = now() WHERE intervention_id = $1 AND is_active = true
			`, interventionID)
		}

		_, _ = tx.Exec(r.Context(), `
			INSERT INTO public.intervention_status_history (intervention_id, from_status, to_status, changed_by)
			VALUES ($1, $2, $3, $4)
		`, interventionID, currentStatus, string(target), user.ID)

		if err := tx.Commit(r.Context()); err != nil {
			platform.WriteError(w, http.StatusInternalServerError, "COMMIT_FAILED", "Erreur validation transaction.")
			return
		}

		platform.WriteJSON(w, http.StatusOK, map[string]any{
			"id":     interventionID,
			"status": target,
		})
	}
}
