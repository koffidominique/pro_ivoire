package config

import (
	"fmt"
	"os"
	"strings"
)

type Config struct {
	AppEnv                  string
	Port                    string
	AllowedOrigins          []string
	SupabaseURL             string
	SupabaseDatabaseURL     string
	SupabaseJWKSURL         string
	SupabaseServiceRoleKey  string
	JWTIssuer               string
	JWTAudience             string
	GoogleMapsServerKey     string
	SuperAdminBootstrapToken string
}

func Load() (*Config, error) {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	appEnv := os.Getenv("APP_ENV")
	if appEnv == "" {
		appEnv = "local"
	}

	originsRaw := os.Getenv("ALLOWED_ORIGINS")
	if originsRaw == "" {
		originsRaw = os.Getenv("APP_URL")
	}
	if originsRaw == "" {
		originsRaw = "http://localhost:3000"
	}

	var origins []string
	for _, o := range strings.Split(originsRaw, ",") {
		trimmed := strings.TrimSpace(o)
		if trimmed != "" {
			origins = append(origins, trimmed)
		}
	}

	supaURL := strings.TrimRight(os.Getenv("SUPABASE_URL"), "/")
	jwksURL := os.Getenv("SUPABASE_JWKS_URL")
	if jwksURL == "" && supaURL != "" {
		jwksURL = supaURL + "/auth/v1/.well-known/jwks.json"
	}

	issuer := os.Getenv("JWT_ISSUER")
	if issuer == "" && supaURL != "" {
		issuer = supaURL + "/auth/v1"
	}

	audience := os.Getenv("JWT_AUDIENCE")
	if audience == "" {
		audience = "authenticated"
	}

	dbURL := os.Getenv("SUPABASE_DATABASE_URL")
	if dbURL == "" && appEnv == "production" {
		return nil, fmt.Errorf("SUPABASE_DATABASE_URL est obligatoire en production")
	}

	return &Config{
		AppEnv:                   appEnv,
		Port:                     port,
		AllowedOrigins:           origins,
		SupabaseURL:              supaURL,
		SupabaseDatabaseURL:      dbURL,
		SupabaseJWKSURL:          jwksURL,
		SupabaseServiceRoleKey:   os.Getenv("SUPABASE_SECRET_KEY"),
		JWTIssuer:                issuer,
		JWTAudience:              audience,
		GoogleMapsServerKey:      os.Getenv("GOOGLE_MAPS_SERVER_KEY"),
		SuperAdminBootstrapToken: os.Getenv("SUPERADMIN_BOOTSTRAP_TOKEN"),
	}, nil
}
