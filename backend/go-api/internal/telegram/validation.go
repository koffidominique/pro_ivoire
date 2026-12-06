package telegram

import (
	"math"
	"strings"
	"unicode/utf8"
)

// Description limits are in Unicode code points, not UTF-8 bytes.
func validDescription(text string) bool {
	text = strings.TrimSpace(text)
	n := utf8.RuneCountInString(text)
	return utf8.ValidString(text) && n >= 8 && n <= 1000
}

func validLocation(lat, lng float64) bool {
	return !math.IsNaN(lat) && !math.IsNaN(lng) && !math.IsInf(lat, 0) && !math.IsInf(lng, 0) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}
