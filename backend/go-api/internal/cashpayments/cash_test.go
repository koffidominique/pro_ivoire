package cashpayments

import "testing"

func TestValidateCashOnlyRule(t *testing.T) {
	if err := ValidateCashOnlyRule("CASH_ONLY"); err != nil {
		t.Fatalf("CASH_ONLY devrait être accepté: %v", err)
	}
	for _, forbidden := range []string{"ORANGE_MONEY", "MTN_MONEY", "WAVE", "CARD", "WALLET"} {
		if err := ValidateCashOnlyRule(forbidden); err == nil {
			t.Fatalf("le moyen de paiement %s devrait être strictement rejeté", forbidden)
		}
	}
}
