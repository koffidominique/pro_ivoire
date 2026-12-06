package telegram

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"net/http"
)

const maxUpdateBytes = 1 << 20

var errInvalidUpdate = errors.New("invalid update")

// Authenticate before parsing an untrusted request body. An empty configured secret
// never authenticates, even if the caller also sends an empty header.
func validWebhookSecret(configured, supplied string) bool {
	return configured != "" && subtle.ConstantTimeCompare([]byte(configured), []byte(supplied)) == 1
}

// decodeWebhook rejects missing IDs, malformed/trailing JSON and oversized bodies.
// Zero is a valid update_id; Telegram may deliver update types we do not use.
func decodeWebhook(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, maxUpdateBytes)
	data, err := io.ReadAll(r.Body)
	if err != nil {
		return errInvalidUpdate
	}
	var envelope struct {
		UpdateID *int64 `json:"update_id"`
	}
	if err := json.Unmarshal(data, &envelope); err != nil || envelope.UpdateID == nil || *envelope.UpdateID < 0 {
		return errInvalidUpdate
	}
	if err := json.Unmarshal(data, dst); err != nil {
		return errInvalidUpdate
	}
	return nil
}
