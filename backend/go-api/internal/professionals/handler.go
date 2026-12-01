package professionals

import (
	"encoding/json"
	"net/http"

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

type RegisterRequest struct {
	BusinessName       string    `json:"business_name"`
	Description        string    `json:"description"`
	PrimaryCategoryID  uuid.UUID `json:"primary_category_id"`
	CommuneID          uuid.UUID `json:"commune_id"`
	ServiceRadiusKm    float64   `json:"service_radius_km"`
	IdentityDocument   string    `json:"identity_document_url"` // Path in storage
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		platform.WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentification requise.")
		return
	}

	var req RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_JSON", "Corps invalide.")
		return
	}
	if len(req.BusinessName) < 2 || req.PrimaryCategoryID == uuid.Nil || req.CommuneID == uuid.Nil {
		platform.WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Nom, catégorie et commune requis.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "DB non configurée.")
		return
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "TX_ERROR", "Erreur serveur.")
		return
	}
	defer tx.Rollback(r.Context())

	// Attribuer le rôle PROFESSIONAL s'il ne l'a pas
	_, _ = tx.Exec(r.Context(), `
		INSERT INTO public.user_roles (user_id, role)
		VALUES ($1, 'PROFESSIONAL')
		ON CONFLICT (user_id, role) DO NOTHING
	`, user.ID)

	var proID uuid.UUID
	err = tx.QueryRow(r.Context(), `
		INSERT INTO public.professional_profiles (
			user_id, business_name, description, primary_category_id,
			commune_id, service_radius_km, verification_status
		) VALUES ($1, $2, $3, $4, $5, $6, 'PENDING_REVIEW')
		ON CONFLICT (user_id) DO UPDATE SET
			business_name = EXCLUDED.business_name,
			description = EXCLUDED.description,
			primary_category_id = EXCLUDED.primary_category_id,
			commune_id = EXCLUDED.commune_id,
			service_radius_km = EXCLUDED.service_radius_km,
			verification_status = 'PENDING_REVIEW',
			updated_at = now()
		RETURNING id
	`, user.ID, req.BusinessName, req.Description, req.PrimaryCategoryID, req.CommuneID, req.ServiceRadiusKm).Scan(&proID)

	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "DB_ERROR", "Erreur lors de la création du profil professionnel.")
		return
	}

	if req.IdentityDocument != "" {
		_, _ = tx.Exec(r.Context(), `
			INSERT INTO public.professional_documents (professional_id, document_type, file_url, status)
			VALUES ($1, 'ID_CARD', $2, 'PENDING')
		`, proID, req.IdentityDocument)
	}

	if err := tx.Commit(r.Context()); err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "COMMIT_FAILED", "Erreur lors de la validation.")
		return
	}

	platform.WriteJSON(w, http.StatusCreated, map[string]any{
		"professional_id": proID,
		"status":          "PENDING_REVIEW",
	})
}

func (h *Handler) GetMe(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		platform.WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentification requise.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "DB non configurée.")
		return
	}

	var proID uuid.UUID
	var bizName, desc, vStatus string
	var catID, comID uuid.UUID
	var radius float64

	err := h.db.QueryRow(r.Context(), `
		SELECT id, business_name, COALESCE(description, ''), primary_category_id, commune_id, service_radius_km, verification_status::text
		FROM public.professional_profiles
		WHERE user_id = $1
	`, user.ID).Scan(&proID, &bizName, &desc, &catID, &comID, &radius, &vStatus)

	if err != nil {
		platform.WriteError(w, http.StatusNotFound, "NOT_FOUND", "Aucun profil professionnel trouvé pour cet utilisateur.")
		return
	}

	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"id":                  proID,
		"business_name":       bizName,
		"description":         desc,
		"primary_category_id": catID,
		"commune_id":          comID,
		"service_radius_km":   radius,
		"verification_status": vStatus,
	})
}
