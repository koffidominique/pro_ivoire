package telegram

import (
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestTelegramCall(t *testing.T) {
	const secret = "test-token-not-real"
	for _, tc := range []struct {
		name      string
		status    int
		body      string
		network   bool
		wantError bool
	}{
		{"success", 200, `{"ok":true}`, false, false},
		{"api rejection", 200, `{"ok":false,"description":"test-token-not-real"}`, false, true},
		{"http error", 429, `{"ok":true}`, false, true},
		{"bad json", 200, `not json`, false, true},
		{"network", 0, "", true, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := &Handler{token: secret, client: &http.Client{Transport: roundTripFunc(func(*http.Request) (*http.Response, error) {
				if tc.network {
					return nil, errors.New(secret)
				}
				return &http.Response{StatusCode: tc.status, Status: http.StatusText(tc.status), Body: io.NopCloser(strings.NewReader(tc.body)), Header: make(http.Header)}, nil
			})}}
			err := h.call(context.Background(), "sendMessage", map[string]any{"text": "test"})
			if (err != nil) != tc.wantError {
				t.Fatalf("error = %v, want error %v", err, tc.wantError)
			}
			if err != nil && strings.Contains(err.Error(), secret) {
				t.Fatal("secret leaked in error")
			}
		})
	}
}
