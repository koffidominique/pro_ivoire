package cashpayments

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ivoirepro/services-ci/backend/go-api/internal/auth"
	"github.com/ivoirepro/services-ci/backend/go-api/internal/platform"
)

// ValidateCashOnlyRule rejette strictement tout moyen de paiement en ligne ou mobile money
func ValidateCashOnlyRule(method string) error {
	if method != "" && method != "CASH_ONLY" {
		return errors.New("seul le règlement en espèces (CASH_ONLY) est autorisé sur la plateforme")
	}
	return nil
}

type Handler struct {
	db *pgxpool.Pool
}

func NewHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

type ReportCashRequest struct {
	PaymentMethod     string `json:"payment_method"`
	ReportedAmountXOF int64  `json:"reported_amount_xof"`
	IsPartial         bool   `json:"is_partial"`
	Notes             string `json:"notes"`
}

func (h *Handler) ReportByPro(w http.ResponseWriter, r *http.Request) {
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
	var req ReportCashRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_JSON", "Corps invalide.")
		return
	}
	if err := ValidateCashOnlyRule(req.PaymentMethod); err != nil {
		platform.WriteError(w, http.StatusBadRequest, "CASH_ONLY_VIOLATION", err.Error())
		return
	}
	if req.ReportedAmountXOF <= 0 {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_AMOUNT", "Le montant déclaré doit être positif.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}

	var proID, clientID uuid.UUID
	var expectedXOF int64
	err = h.db.QueryRow(r.Context(), `
		SELECT pp.id, i.client_id, COALESCE(i.final_amount_xof, 0)
		FROM public.interventions i
		JOIN public.professional_profiles pp ON pp.id = i.professional_id
		WHERE i.id = $1 AND pp.user_id = $2
	`, interventionID, user.ID).Scan(&proID, &clientID, &expectedXOF)
	if err != nil {
		platform.WriteError(w, http.StatusForbidden, "FORBIDDEN", "Intervention non attribuée à ce professionnel.")
		return
	}

	var recordID uuid.UUID
	err = h.db.QueryRow(r.Context(), `
		INSERT INTO public.cash_payment_records (
			intervention_id, professional_id, client_id, payment_method,
			expected_amount_xof, reported_amount_xof, is_partial, status, reported_by_pro_at, notes
		) VALUES ($1, $2, $3, 'CASH_ONLY', $4, $5, $6, 'REPORTED_BY_PROFESSIONAL', now(), $7)
		ON CONFLICT (intervention_id) DO UPDATE SET
			reported_amount_xof = EXCLUDED.reported_amount_xof,
			is_partial = EXCLUDED.is_partial,
			status = 'REPORTED_BY_PROFESSIONAL',
			reported_by_pro_at = now(),
			notes = EXCLUDED.notes
		RETURNING id
	`, interventionID, proID, clientID, expectedXOF, req.ReportedAmountXOF, req.IsPartial, req.Notes).Scan(&recordID)
	if err != nil {
		platform.WriteError(w, http.StatusInternalServerError, "DB_ERROR", "Échec d'enregistrement du paiement espèces.")
		return
	}

	_, _ = h.db.Exec(r.Context(), `UPDATE public.interventions SET status = 'PAYMENT_REPORTED', updated_at = now() WHERE id = $1`, interventionID)

	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"cash_payment_id": recordID,
		"status":          "REPORTED_BY_PROFESSIONAL",
		"payment_method":  "CASH_ONLY",
	})
}

func (h *Handler) ConfirmByClient(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		platform.WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentification requise.")
		return
	}
	cashPaymentID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		platform.WriteError(w, http.StatusBadRequest, "INVALID_ID", "Identifiant invalide.")
		return
	}
	if h.db == nil {
		platform.WriteError(w, http.StatusServiceUnavailable, "DB_NOT_CONFIGURED", "Base Supabase PostgreSQL non configurée.")
		return
	}

	var interventionID uuid.UUID
	var reportedAmount int64
	err = h.db.QueryRow(r.Context(), `
		SELECT intervention_id, reported_amount_xof
		FROM public.cash_payment_records
		WHERE id = $1 AND client_id = $2 AND status = 'REPORTED_BY_PROFESSIONAL'
	`, cashPaymentID, user.ID).Scan(&interventionID, &reportedAmount)
	if err != nil {
		platform.WriteError(w, http.StatusForbidden, "CONFIRMATION_NOT_ALLOWED", "Confirmation impossible : aucun encaissement déclaré en attente pour ce client.")
		return
	}

	_, _ = h.db.Exec(r.Context(), `
		INSERT INTO public.cash_payment_confirmations (cash_payment_id, confirmed_by_client_id, confirmed_amount_xof)
		VALUES ($1, $2, $3)
	`, cashPaymentID, user.ID, reportedAmount)
	_, _ = h.db.Exec(r.Context(), `UPDATE public.cash_payment_records SET status = 'CONFIRMED_BY_CLIENT' WHERE id = $1`, cashPaymentID)
	_, _ = h.db.Exec(r.Context(), `UPDATE public.interventions SET status = 'CLOSED', final_amount_xof = $1, updated_at = now() WHERE id = $2`, reportedAmount, interventionID)

	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"cash_payment_id": cashPaymentID,
		"status":          "CONFIRMED_BY_CLIENT",
	})
}
