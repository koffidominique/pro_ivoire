package telegram

import (
	"math"
	"strings"
	"testing"
)

func TestValidDescription(t *testing.T) {
	for _, tc := range []struct {
		text  string
		valid bool
	}{
		{"  trop  ", false}, {"éééééééé", true}, {strings.Repeat("a", 1000), true},
		{strings.Repeat("a", 1001), false}, {"\xffinvalid", false},
	} {
		if got := validDescription(tc.text); got != tc.valid {
			t.Fatalf("validDescription(%q) = %v", tc.text, got)
		}
	}
}

func TestValidLocation(t *testing.T) {
	for _, tc := range []struct {
		lat, lng float64
		valid    bool
	}{
		{5.35, -4.02, true}, {-90, 180, true}, {91, 0, false}, {0, -181, false},
		{math.NaN(), 0, false}, {0, math.Inf(1), false},
	} {
		if got := validLocation(tc.lat, tc.lng); got != tc.valid {
			t.Fatalf("validLocation(%v,%v) = %v", tc.lat, tc.lng, got)
		}
	}
}
