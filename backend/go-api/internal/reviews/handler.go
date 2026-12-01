package reviews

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

type CreateReviewRequest struct {
	Rating    int      `json:"rating"`
	Comment   string   `json:"comment"`
	PhotoURLs []string `json:"photo_urls"`
}

// CreateReview autorise uniquement 1 avis par intervention clôturée appartenant au client
func (h *Handler) CreateReview(w http.ResponseWriter, r *http.Request) {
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
	var req CreateReviewRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Rating < 1 || req.Rating > 5 || len(req.Comment) < 3 {
		platform.WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Note (1 à 5) et commentaire requis.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}

	var proID uuid.UUID
	var status string
	err = h.db.QueryRow(r.Context(), `
		SELECT professional_id, status::text
		FROM public.interventions
		WHERE id = $1 AND client_id = $2
	`, interventionID, user.ID).Scan(&proID, &status)
	if err != nil {
		platform.WriteError(w, http.StatusForbidden, "FORBIDDEN", "Intervention non trouvée pour ce client.")
		return
	}
	if status != "CLOSED" {
		platform.WriteError(w, http.StatusConflict, "INTERVENTION_NOT_CLOSED", "Un avis ne peut être déposé qu'après clôture complète de l'intervention.")
		return
	}

	var reviewID uuid.UUID
	err = h.db.QueryRow(r.Context(), `
		INSERT INTO public.reviews (intervention_id, client_id, professional_id, rating, comment, photo_urls)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id
	`, interventionID, user.ID, proID, req.Rating, req.Comment, req.PhotoURLs).Scan(&reviewID)
	if err != nil {
		platform.WriteError(w, http.StatusConflict, "ALREADY_REVIEWED", "Un avis a déjà été déposé pour cette intervention.")
		return
	}

	_, _ = h.db.Exec(r.Context(), `
		UPDATE public.professional_profiles
		SET reviews_count = (SELECT COUNT(*) FROM public.reviews WHERE professional_id = $1 AND moderation_status = 'PUBLISHED'),
		    rating_avg = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM public.reviews WHERE professional_id = $1 AND moderation_status = 'PUBLISHED'), 0)
		WHERE id = $1
	`, proID)

	platform.WriteJSON(w, http.StatusCreated, map[string]any{"review_id": reviewID})
}
