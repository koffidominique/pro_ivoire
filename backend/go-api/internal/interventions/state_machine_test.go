package interventions

import "testing"

func TestValidTransitions(t *testing.T) {
	valid := [][2]Status{
		{StatusSubmitted, StatusAccepted},
		{StatusAccepted, StatusEnRoute},
		{StatusEnRoute, StatusArrived},
		{StatusArrived, StatusDiagnosis},
		{StatusDiagnosis, StatusQuotePending},
		{StatusQuotePending, StatusQuoteAccepted},
		{StatusQuoteAccepted, StatusInProgress},
		{StatusInProgress, StatusCompletedPendingConfirmation},
		{StatusCompletedPendingConfirmation, StatusPaymentReported},
		{StatusPaymentReported, StatusClosed},
	}

	for _, pair := range valid {
		if !CanTransition(pair[0], pair[1]) {
			t.Fatalf("transition attendue valide mais refusée : %s -> %s", pair[0], pair[1])
		}
	}
}

func TestForbiddenTransitions(t *testing.T) {
	invalid := [][2]Status{
		{StatusSubmitted, StatusClosed},
		{StatusClosed, StatusInProgress},
		{StatusCancelled, StatusAccepted},
		{StatusAccepted, StatusPaymentReported},
	}

	for _, pair := range invalid {
		if CanTransition(pair[0], pair[1]) {
			t.Fatalf("transition interdite autorisée à tort : %s -> %s", pair[0], pair[1])
		}
	}
}
