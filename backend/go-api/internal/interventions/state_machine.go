package interventions

import "fmt"

type Status string

const (
	StatusDraft                        Status = "DRAFT"
	StatusSubmitted                    Status = "SUBMITTED"
	StatusSearching                    Status = "SEARCHING"
	StatusOffered                      Status = "OFFERED"
	StatusAccepted                     Status = "ACCEPTED"
	StatusEnRoute                      Status = "EN_ROUTE"
	StatusArrived                      Status = "ARRIVED"
	StatusDiagnosis                    Status = "DIAGNOSIS"
	StatusQuotePending                 Status = "QUOTE_PENDING"
	StatusQuoteAccepted                Status = "QUOTE_ACCEPTED"
	StatusInProgress                   Status = "IN_PROGRESS"
	StatusCompletedPendingConfirmation Status = "COMPLETED_PENDING_CONFIRMATION"
	StatusPaymentReported              Status = "PAYMENT_REPORTED"
	StatusClosed                       Status = "CLOSED"
	StatusDeclined                     Status = "DECLINED"
	StatusExpired                      Status = "EXPIRED"
	StatusCancelled                    Status = "CANCELLED"
	StatusQuoteRejected                Status = "QUOTE_REJECTED"
	StatusDisputed                     Status = "DISPUTED"
)

var allowedTransitions = map[Status][]Status{
	StatusDraft:                        {StatusSubmitted, StatusCancelled},
	StatusSubmitted:                    {StatusSearching, StatusOffered, StatusAccepted, StatusCancelled},
	StatusSearching:                    {StatusOffered, StatusAccepted, StatusExpired, StatusCancelled},
	StatusOffered:                      {StatusAccepted, StatusDeclined, StatusExpired, StatusCancelled},
	StatusAccepted:                     {StatusEnRoute, StatusCancelled, StatusDisputed},
	StatusEnRoute:                      {StatusArrived, StatusCancelled, StatusDisputed},
	StatusArrived:                      {StatusDiagnosis, StatusInProgress, StatusCancelled, StatusDisputed},
	StatusDiagnosis:                    {StatusQuotePending, StatusInProgress, StatusCancelled},
	StatusQuotePending:                 {StatusQuoteAccepted, StatusQuoteRejected, StatusCancelled},
	StatusQuoteRejected:                {StatusQuotePending, StatusCancelled},
	StatusQuoteAccepted:                {StatusInProgress, StatusCancelled},
	StatusInProgress:                   {StatusCompletedPendingConfirmation, StatusDisputed},
	StatusCompletedPendingConfirmation: {StatusPaymentReported, StatusDisputed},
	StatusPaymentReported:              {StatusClosed, StatusDisputed},
	StatusDisputed:                     {StatusClosed, StatusCancelled},
}

func CanTransition(from, to Status) bool {
	nexts, ok := allowedTransitions[from]
	if !ok {
		return false
	}
	for _, candidate := range nexts {
		if candidate == to {
			return true
		}
	}
	return false
}

func ValidateTransition(from, to Status) error {
	if !CanTransition(from, to) {
		return fmt.Errorf("transition d'état interdite : %s -> %s", from, to)
	}
	return nil
}
