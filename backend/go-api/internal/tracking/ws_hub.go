package tracking

import (
	"context"
	"encoding/json"
	"math"
	"net/http"
	"sync"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ivoirepro/services-ci/backend/go-api/internal/auth"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/platform"
)

type GPSUpdate struct {
	InterventionID uuid.UUID `json:"intervention_id"`
	Lat            float64   `json:"lat"`
	Lng            float64   `json:"lng"`
	AccuracyMeters float64   `json:"accuracy_meters"`
	Heading        float64   `json:"heading"`
	SpeedMPS       float64   `json:"speed_mps"`
	RecordedAt     time.Time `json:"recorded_at"`
}

type Hub struct {
	mu       sync.RWMutex
	rooms    map[uuid.UUID]map[*websocket.Conn]struct{}
	lastSent map[uuid.UUID]GPSUpdate
	db       *pgxpool.Pool
	upgrader websocket.Upgrader
}

func NewHub(db *pgxpool.Pool, allowedOrigins []string) *Hub {
	return &Hub{
		rooms:    make(map[uuid.UUID]map[*websocket.Conn]struct{}),
		lastSent: make(map[uuid.UUID]GPSUpdate),
		db:       db,
		upgrader: websocket.Upgrader{
			CheckOrigin: func(r *http.Request) bool {
				origin := r.Header.Get("Origin")
				if origin == "" {
					return true
				}
				for _, allowed := range allowedOrigins {
					if allowed == origin {
						return true
					}
				}
				return false
			},
		},
	}
}

func haversineMeters(lat1, lng1, lat2, lng2 float64) float64 {
	const R = 6371000.0
	dLat := (lat2 - lat1) * math.Pi / 180.0
	dLng := (lng2 - lng1) * math.Pi / 180.0
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(lat1*math.Pi/180.0)*math.Cos(lat2*math.Pi/180.0)*math.Sin(dLng/2)*math.Sin(dLng/2)
	return R * 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}

// RecordAndBroadcast applique le filtrage de fréquence (>= 3s ou >= 15m) et l'anti-usurpation
func (h *Hub) RecordAndBroadcast(ctx context.Context, update GPSUpdate) error {
	h.mu.Lock()
	prev, hasPrev := h.lastSent[update.InterventionID]
	if hasPrev {
		dt := update.RecordedAt.Sub(prev.RecordedAt).Seconds()
		dist := haversineMeters(prev.Lat, prev.Lng, update.Lat, update.Lng)
		if dt > 0 && (dist/dt)*3.6 > 180.0 {
			h.mu.Unlock()
			return nil // Rejet anti-usurpation (> 180 km/h)
		}
		if dt < 3 && dist < 15 {
			h.mu.Unlock()
			return nil // Limitation du débit pour économie batterie/DB
		}
	}
	h.lastSent[update.InterventionID] = update
	conns := h.rooms[update.InterventionID]
	h.mu.Unlock()

	if h.db != nil {
		_, _ = h.db.Exec(ctx, `
			UPDATE public.location_sessions
			SET last_point = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
			    last_heading = $3,
			    last_speed_mps = $4,
			    last_recorded_at = $5
			WHERE intervention_id = $6 AND is_active = true
		`, update.Lng, update.Lat, update.Heading, update.SpeedMPS, update.RecordedAt, update.InterventionID)
	}

	payload, _ := json.Marshal(update)
	for conn := range conns {
		_ = conn.WriteMessage(websocket.TextMessage, payload)
	}
	return nil
}

func (h *Hub) HandleWebSocket() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		interventionID, err := uuid.Parse(chi.URLParam(r, "id"))
		if err != nil {
			platform.WriteError(w, http.StatusBadRequest, "INVALID_ID", "Identifiant invalide.")
			return
		}

		ticketStr := r.URL.Query().Get("ticket")
		if ticketStr == "" {
			platform.WriteError(w, http.StatusUnauthorized, "MISSING_TICKET", "Ticket WebSocket requis.")
			return
		}
		ticketID, err := uuid.Parse(ticketStr)
		if err != nil {
			platform.WriteError(w, http.StatusUnauthorized, "INVALID_TICKET", "Format du ticket WebSocket invalide.")
			return
		}

		var userID uuid.UUID
		if h.db != nil {
			err = h.db.QueryRow(r.Context(), `
				UPDATE public.ws_tickets
				SET used_at = now()
				WHERE id = $1 AND intervention_id = $2 AND used_at IS NULL AND expires_at > now()
				RETURNING user_id
			`, ticketID, interventionID).Scan(&userID)
			if err != nil {
				platform.WriteError(w, http.StatusUnauthorized, "TICKET_EXPIRED_OR_USED", "Ticket WebSocket expiré ou déjà utilisé.")
				return
			}
		} else {
			platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base de données indisponible.")
			return
		}

		// Vérifier que l'utilisateur est bien le client ou le professionnel affecté pendant une phase autorisée
		if h.db != nil {
			var allowed bool
			_ = h.db.QueryRow(r.Context(), `
				SELECT EXISTS (
					SELECT 1 FROM public.interventions i
					LEFT JOIN public.professional_profiles pp ON pp.id = i.professional_id
					WHERE i.id = $1
					  AND i.status IN ('ACCEPTED', 'EN_ROUTE', 'ARRIVED')
					  AND (i.client_id = $2 OR pp.user_id = $2)
				)
			`, interventionID, userID).Scan(&allowed)
			if !allowed {
				platform.WriteError(w, http.StatusForbidden, "FORBIDDEN_TRACKING", "Suivi non autorisé pour cette mission.")
				return
			}
		}

		conn, err := h.upgrader.Upgrade(w, r, nil)
		if err != nil {
			return
		}
		defer conn.Close()

		h.mu.Lock()
		if h.rooms[interventionID] == nil {
			h.rooms[interventionID] = make(map[*websocket.Conn]struct{})
		}
		h.rooms[interventionID][conn] = struct{}{}
		last, hasLast := h.lastSent[interventionID]
		h.mu.Unlock()

		if hasLast {
			if b, err := json.Marshal(last); err == nil {
				_ = conn.WriteMessage(websocket.TextMessage, b)
			}
		}

		for {
			_, msg, err := conn.ReadMessage()
			if err != nil {
				break
			}
			var incoming GPSUpdate
			if err := json.Unmarshal(msg, &incoming); err == nil {
				incoming.InterventionID = interventionID
				if incoming.RecordedAt.IsZero() {
					incoming.RecordedAt = time.Now().UTC()
				}
				_ = h.RecordAndBroadcast(r.Context(), incoming)
			}
		}

		h.mu.Lock()
		delete(h.rooms[interventionID], conn)
		h.mu.Unlock()
	}
}
