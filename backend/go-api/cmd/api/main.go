package main

import (
	"context"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ivoirepro/services-ci/backend/go-api/internal/admin"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/auth"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/boosts"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/cashpayments"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/config"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/interventions"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/platform"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/professionals"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/quotes"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/reviews"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/search"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/tracking"
)

func main() {
	logger := platform.NewLogger()
	cfg, err := config.Load()
	if err != nil {
		logger.Error("erreur configuration", "error", err)
		os.Exit(1)
	}

	var db *pgxpool.Pool
	if cfg.SupabaseDatabaseURL != "" {
		db, err = pgxpool.New(context.Background(), cfg.SupabaseDatabaseURL)
		if err != nil {
			logger.Error("connexion PostgreSQL impossible", "error", err)
			os.Exit(1)
		}
		defer db.Close()
	} else {
		logger.Error("SUPABASE_DATABASE_URL absente : démarrage impossible"); os.Exit(1)
	}

	verifier := auth.NewJWKSVerifier(cfg.SupabaseJWKSURL, cfg.JWTIssuer, cfg.JWTAudience)
	limiter := platform.NewRateLimiter(120, time.Minute)
	trackingHub := tracking.NewHub(db, cfg.AllowedOrigins)
	intHandler := interventions.NewHandler(db)
	quoteHandler := quotes.NewHandler(db)
	cashHandler := cashpayments.NewHandler(db)
	boostHandler := boosts.NewHandler(db)
	reviewHandler := reviews.NewHandler(db)
	adminHandler := admin.NewHandler(db)
	searchHandler := search.NewHandler(db)
	profileHandler := auth.NewProfileHandler(db)
	professionalHandler := professionals.NewHandler(db)

	ticketHandler := tracking.NewTicketHandler(db)

	r := chi.NewRouter()
	r.Use(chimw.RequestID)
	r.Use(chimw.RealIP)
	r.Use(chimw.Recoverer)
	r.Use(platform.RateLimitMiddleware(limiter))
	r.Use(corsMiddleware(cfg.AllowedOrigins))

	r.Route("/api/v1", func(api chi.Router) {
		api.Get("/health", func(w http.ResponseWriter, r *http.Request) {
			platform.WriteJSON(w, http.StatusOK, map[string]any{
				"status":   "ok",
				"service":  "ivoirepro-go-api",
				"timezone": "Africa/Abidjan",
				"currency": "XOF",
			})
		})
		
		api.Get("/ready", func(w http.ResponseWriter, r *http.Request) {
			if db == nil {
				platform.WriteError(w, http.StatusServiceUnavailable, "SERVICE_UNAVAILABLE", "Database not configured")
				return
			}
			err := db.Ping(r.Context())
			if err != nil {
				platform.WriteError(w, http.StatusServiceUnavailable, "SERVICE_UNAVAILABLE", "Database ping failed")
				return
			}
			platform.WriteJSON(w, http.StatusOK, map[string]any{
				"status": "ready",
			})
		})

		api.Get("/search/professionals", searchHandler.Professionals)
		api.Get("/search/categories", searchHandler.Categories)
		api.Get("/search/nearby", searchHandler.Nearby)

		api.Get("/ws/interventions/{id}/tracking", trackingHub.HandleWebSocket())

		api.Group(func(priv chi.Router) {
			priv.Use(auth.RequireAuth(verifier, db))

			priv.Get("/auth/me", func(w http.ResponseWriter, r *http.Request) {
				u, _ := auth.UserFromContext(r.Context())
				platform.WriteJSON(w, http.StatusOK, u)
			})
			priv.Post("/auth/profile", profileHandler.UpsertProfile)

			priv.Post("/professionals/register", professionalHandler.Register)
			priv.Get("/professionals/me", professionalHandler.GetMe)

			priv.Post("/interventions/{id}/ws-ticket", ticketHandler.CreateTicket)

			priv.Post("/interventions", intHandler.Create)
			priv.Post("/interventions/{id}/accept", intHandler.Accept)
			priv.Post("/interventions/{id}/decline", intHandler.Transition(interventions.StatusDeclined))
			priv.Post("/interventions/{id}/en-route", intHandler.Transition(interventions.StatusEnRoute))
			priv.Post("/interventions/{id}/arrived", intHandler.Transition(interventions.StatusArrived))
			priv.Post("/interventions/{id}/start", intHandler.Transition(interventions.StatusInProgress))
			priv.Post("/interventions/{id}/complete", intHandler.Transition(interventions.StatusCompletedPendingConfirmation))
			priv.Post("/interventions/{id}/cancel", intHandler.Transition(interventions.StatusCancelled))

			priv.Post("/interventions/{id}/quotes", quoteHandler.CreateQuote)
			priv.Post("/quotes/{id}/accept", quoteHandler.AcceptQuote)
			priv.Post("/quotes/{id}/reject", quoteHandler.RejectQuote)

			priv.Post("/interventions/{id}/cash-payment", cashHandler.ReportByPro)
			priv.Post("/cash-payments/{id}/confirm", cashHandler.ConfirmByClient)

			priv.Post("/boost-orders", boostHandler.CreateOrder)
			priv.Post("/interventions/{id}/review", reviewHandler.CreateReview)

			priv.Group(func(adm chi.Router) {
				adm.Use(auth.RequireAnyRole("SUPER_ADMIN", "ADMIN", "MODERATOR", "CASHIER"))
				adm.Get("/admin/dashboard", searchHandler.AdminSummary)
				adm.Post("/admin/professionals/{id}/verify", adminHandler.VerifyProfessional)
				adm.Post("/admin/users/{id}/suspend", adminHandler.ToggleUserSuspension)
				adm.Post("/admin/boost-orders/{id}/activate", boostHandler.ValidateAndActivate)
			})
		})
	})

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           r,
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		logger.Info("API Go IvoirePro démarrée", "port", cfg.Port, "env", cfg.AppEnv)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			logger.Error("erreur serveur HTTP", "error", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
}

func corsMiddleware(allowed []string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			origin := r.Header.Get("Origin")
			for _, a := range allowed {
				if a == origin {
					w.Header().Set("Access-Control-Allow-Origin", origin)
					w.Header().Set("Vary", "Origin")
					break
				}
			}
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
