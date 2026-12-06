package config

import (
	"os"
	"strings"
)

type Config struct {
	AppEnv                   string
	Port                     string
	AllowedOrigins           []string
	SupabaseURL              string
	SupabaseDatabaseURL      string
	SupabaseJWKSURL          string
	SupabaseServiceRoleKey   string
	JWTIssuer                string
	JWTAudience              string
	GoogleMapsServerKey      string
	SuperAdminBootstrapToken string
	TelegramBotToken         string
	TelegramWebhookSecret    string
	TelegramAdminChatID      string
	PublicAppURL             string
	TelegramWebhookURL       string
}

func Load() (*Config, error) {
	port := os.Getenv("PORT")
	if port == "" { port = "8080" }
	appEnv := os.Getenv("APP_ENV")
	if appEnv == "" { appEnv = "local" }
	originsRaw := os.Getenv("ALLOWED_ORIGINS")
	if originsRaw == "" { originsRaw = os.Getenv("APP_URL") }
	if originsRaw == "" { originsRaw = "http://localhost:3000" }
	var origins []string
	for _, origin := range strings.Split(originsRaw, ",") {
		if value := strings.TrimSpace(origin); value != "" { origins = append(origins, value) }
	}
	supaURL := strings.TrimRight(os.Getenv("SUPABASE_URL"), "/")
	jwksURL := os.Getenv("SUPABASE_JWKS_URL")
	if jwksURL == "" && supaURL != "" { jwksURL = supaURL + "/auth/v1/.well-known/jwks.json" }
	issuer := os.Getenv("JWT_ISSUER")
	if issuer == "" && supaURL != "" { issuer = supaURL + "/auth/v1" }
	audience := os.Getenv("JWT_AUDIENCE")
	if audience == "" { audience = "authenticated" }

	return &Config{
		AppEnv: appEnv,
		Port: port,
		AllowedOrigins: origins,
		SupabaseURL: supaURL,
		SupabaseDatabaseURL: os.Getenv("SUPABASE_DATABASE_URL"),
		SupabaseJWKSURL: jwksURL,
		SupabaseServiceRoleKey: os.Getenv("SUPABASE_SECRET_KEY"),
		JWTIssuer: issuer,
		JWTAudience: audience,
		GoogleMapsServerKey: os.Getenv("GOOGLE_MAPS_SERVER_KEY"),
		SuperAdminBootstrapToken: os.Getenv("SUPERADMIN_BOOTSTRAP_TOKEN"),
		TelegramBotToken: os.Getenv("TELEGRAM_BOT_TOKEN"),
		TelegramWebhookSecret: os.Getenv("TELEGRAM_WEBHOOK_SECRET"),
		TelegramAdminChatID: os.Getenv("TELEGRAM_ADMIN_CHAT_ID"),
		PublicAppURL: strings.TrimRight(os.Getenv("PUBLIC_APP_URL"), "/"),
		TelegramWebhookURL: strings.TrimRight(os.Getenv("TELEGRAM_WEBHOOK_URL"), "/"),
	}, nil
}
