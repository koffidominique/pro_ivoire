package auth

import (
	"encoding/json"
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/platform"
)

type ProfileHandler struct {
	db *pgxpool.Pool
}

func NewProfileHandler(db *pgxpool.Pool) *ProfileHandler {
	return &ProfileHandler{db: db}
}

type CreateProfileRequest struct {
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	PhoneE164 string `json:"phone_e164"`
}

func (h *ProfileHandler) UpsertProfile(w http.ResponseWriter, r *http.Request) {
	user, ok := UserFromContext(r.Context())
	if !ok {
		platform.WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentification requise.")
		return
	}
	var req CreateProfileRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_JSON", "Corps de requête invalide.")
		return
	}
	if len(req.FirstName) < 2 || len(req.LastName) < 2 || req.PhoneE164 == "" {
		platform.WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Prénom, nom et numéro de téléphone requis.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base de données non configurée.")
		return
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "TX_ERROR", "Erreur transactionnelle.")
		return
	}
	defer tx.Rollback(r.Context())

	// Upsert dans public.profiles
	_, err = tx.Exec(r.Context(), `
		INSERT INTO public.profiles (id, phone_e164, first_name, last_name)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (id) DO UPDATE SET
			first_name = EXCLUDED.first_name,
			last_name = EXCLUDED.last_name,
			updated_at = now()
	`, user.ID, req.PhoneE164, req.FirstName, req.LastName)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "DB_ERROR", "Impossible d'enregistrer le profil.")
		return
	}

	// S'assurer qu'il a au moins le rôle CLIENT
	_, _ = tx.Exec(r.Context(), `
		INSERT INTO public.user_roles (user_id, role)
		VALUES ($1, 'CLIENT')
		ON CONFLICT (user_id, role) DO NOTHING
	`, user.ID)

	if err := tx.Commit(r.Context()); err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "COMMIT_FAILED", "Erreur validation transaction.")
		return
	}

	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"id":         user.ID,
		"first_name": req.FirstName,
		"last_name":  req.LastName,
		"roles":      []string{"CLIENT"},
	})
}
