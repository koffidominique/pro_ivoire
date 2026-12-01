package search

import (
	"net/http"
	"strconv"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ivoirepro/services-ci/backend/go-api/internal/platform"
)

type Handler struct {
	db *pgxpool.Pool
}

func NewHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Nearby(w http.ResponseWriter, r *http.Request) {
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}
	lat, err1 := strconv.ParseFloat(r.URL.Query().Get("lat"), 64)
	lng, err2 := strconv.ParseFloat(r.URL.Query().Get("lng"), 64)
	if err1 != nil || err2 != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_COORDS", "Paramètres lat et lng requis.")
		return
	}
	radiusKm := 15.0
	if raw := r.URL.Query().Get("radius_km"); raw != "" {
		if parsed, err := strconv.ParseFloat(raw, 64); err == nil && parsed > 0 && parsed <= 100 {
			radiusKm = parsed
		}
	}
	var catID *uuid.UUID
	if raw := r.URL.Query().Get("category_id"); raw != "" {
		if parsed, err := uuid.Parse(raw); err == nil {
			catID = &parsed
		}
	}
	var communeID *uuid.UUID
	if raw := r.URL.Query().Get("commune_id"); raw != "" {
		if parsed, err := uuid.Parse(raw); err == nil {
			communeID = &parsed
		}
	}
	availOnly := r.URL.Query().Get("available_now") == "true"

	rows, err := h.db.Query(r.Context(), `
		SELECT professional_id, business_name, category_id, commune_id, distance_km,
		       rating_avg, reviews_count, is_available_now, is_sponsored, visibility_rank, is_demo_data
		FROM public.search_professionals_nearby($1, $2, $3, $4, $5, $6, 0)
	`, lat, lng, radiusKm, catID, communeID, availOnly)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "SEARCH_ERROR", "Erreur lors de la recherche géographique.")
		return
	}
	defer rows.Close()

	results := make([]map[string]any, 0)
	for rows.Next() {
		var id, cID, comID uuid.UUID
		var name string
		var dist, rating float64
		var revCount, visRank int
		var avail, sponsored, isDemo bool
		if err := rows.Scan(&id, &name, &cID, &comID, &dist, &rating, &revCount, &avail, &sponsored, &visRank, &isDemo); err == nil {
			results = append(results, map[string]any{
				"id":               id,
				"business_name":    name,
				"category_id":      cID,
				"commune_id":       comID,
				"distance_km":      dist,
				"rating_avg":       rating,
				"reviews_count":    revCount,
				"is_available_now": avail,
				"is_sponsored":     sponsored,
				"visibility_rank":  visRank,
				"is_demo_data":     isDemo,
			})
		}
	}
	platform.WriteJSON(w, http.StatusOK, map[string]any{"items": results})
}

func (h *Handler) Professionals(w http.ResponseWriter, r *http.Request) {
	h.Nearby(w, r)
}

func (h *Handler) Categories(w http.ResponseWriter, r *http.Request) {
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}
	rows, err := h.db.Query(r.Context(), `
		SELECT id, name, slug, description, icon_name, display_order
		FROM public.service_categories
		WHERE is_active = true
		ORDER BY display_order ASC
	`)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "DB_ERROR", "Erreur lecture catégories.")
		return
	}
	defer rows.Close()
	items := make([]map[string]any, 0)
	for rows.Next() {
		var id uuid.UUID
		var name, slug, icon string
		var desc *string
		var order int
		if err := rows.Scan(&id, &name, &slug, &desc, &icon, &order); err == nil {
			items = append(items, map[string]any{
				"id":            id,
				"name":          name,
				"slug":          slug,
				"description":   desc,
				"icon_name":     icon,
				"display_order": order,
			})
		}
	}
	platform.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (h *Handler) AdminSummary(w http.ResponseWriter, r *http.Request) {
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}
	var prosTotal, prosApproved, prosPending, interventionsToday int
	_ = h.db.QueryRow(r.Context(), `SELECT COUNT(*) FROM public.professional_profiles`).Scan(&prosTotal)
	_ = h.db.QueryRow(r.Context(), `SELECT COUNT(*) FROM public.professional_profiles WHERE verification_status = 'APPROVED'`).Scan(&prosApproved)
	_ = h.db.QueryRow(r.Context(), `SELECT COUNT(*) FROM public.professional_profiles WHERE verification_status IN ('PENDING_REVIEW','UNDER_REVIEW')`).Scan(&prosPending)
	_ = h.db.QueryRow(r.Context(), `SELECT COUNT(*) FROM public.interventions WHERE created_at >= date_trunc('day', now())`).Scan(&interventionsToday)

	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"professionals_total":    prosTotal,
		"professionals_approved": prosApproved,
		"professionals_pending":  prosPending,
		"interventions_today":    interventionsToday,
	})
}
