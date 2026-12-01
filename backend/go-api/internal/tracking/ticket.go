package tracking

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ivoirepro/services-ci/backend/go-api/internal/auth"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/platform"
)

type TicketHandler struct {
	db *pgxpool.Pool
}

func NewTicketHandler(db *pgxpool.Pool) *TicketHandler {
	return &TicketHandler{db: db}
}

func (h *TicketHandler) CreateTicket(w http.ResponseWriter, r *http.Request) {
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
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base de données non configurée.")
		return
	}

	var allowed bool
	err = h.db.QueryRow(r.Context(), `
		SELECT EXISTS (
			SELECT 1 FROM public.interventions i
			LEFT JOIN public.professional_profiles pp ON pp.id = i.professional_id
			WHERE i.id = $1
			  AND i.status IN ('ACCEPTED', 'EN_ROUTE', 'ARRIVED')
			  AND (i.client_id = $2 OR pp.user_id = $2)
		)
	`, interventionID, user.ID).Scan(&allowed)
	if err != nil || !allowed {
		platform.WriteError(w, http.StatusForbidden, "FORBIDDEN", "Suivi non autorisé pour cette mission.")
		return
	}

	var ticketID uuid.UUID
	err = h.db.QueryRow(r.Context(), `
		INSERT INTO public.ws_tickets (intervention_id, user_id)
		VALUES ($1, $2)
		RETURNING id
	`, interventionID, user.ID).Scan(&ticketID)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "DB_ERROR", "Impossible de générer le ticket WebSocket.")
		return
	}

	platform.WriteJSON(w, http.StatusCreated, map[string]any{
		"ticket": ticketID,
	})
}
