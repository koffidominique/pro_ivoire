package telegram

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestWebhookSecret(t *testing.T) {
	for _, tc := range []struct {
		configured, supplied string
		want                 bool
	}{
		{"secret", "secret", true}, {"secret", "wrong", false}, {"", "", false}, {"secret", "", false},
	} {
		if got := validWebhookSecret(tc.configured, tc.supplied); got != tc.want {
			t.Fatalf("validWebhookSecret = %v, want %v", got, tc.want)
		}
	}
}

func TestDecodeWebhook(t *testing.T) {
	for _, tc := range []struct {
		name, body string
		valid      bool
	}{
		{"zero is valid", `{"update_id":0}`, true},
		{"normal", `{"update_id":42,"message":{"text":"bonjour"}}`, true},
		{"missing", `{}`, false}, {"null", `{"update_id":null}`, false},
		{"negative", `{"update_id":-1}`, false}, {"fraction", `{"update_id":1.5}`, false},
		{"trailing", `{"update_id":1} {}`, false}, {"malformed", `{`, false},
		{"oversized", `{"update_id":1,"text":"` + strings.Repeat("x", maxUpdateBytes) + `"}`, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			request := httptest.NewRequest("POST", "/", strings.NewReader(tc.body))
			var dst map[string]any
			err := decodeWebhook(httptest.NewRecorder(), request, &dst)
			if (err == nil) != tc.valid {
				t.Fatalf("error = %v, want valid %v", err, tc.valid)
			}
		})
	}
}
