package auth

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ivoirepro/services-ci/backend/go-api/internal/platform"
)

type ContextKey string

const (
	UserContextKey ContextKey = "auth_user"
)

type AuthenticatedUser struct {
	ID          uuid.UUID
	Roles       []string
	IsSuspended bool
}

func (u *AuthenticatedUser) HasRole(role string) bool {
	for _, r := range u.Roles {
		if r == role {
			return true
		}
	}
	return false
}

func (u *AuthenticatedUser) IsStaff() bool {
	return u.HasRole("SUPER_ADMIN") || u.HasRole("ADMIN") || u.HasRole("MODERATOR") || u.HasRole("CASHIER")
}

type JWK struct {
	Kid string `json:"kid"`
	Kty string `json:"kty"`
	Alg string `json:"alg"`
	Crv string `json:"crv"`
	X   string `json:"x"`
	Y   string `json:"y"`
	N   string `json:"n"`
	E   string `json:"e"`
}

type JWKS struct {
	Keys []JWK `json:"keys"`
}

type JWKSVerifier struct {
	jwksURL  string
	issuer   string
	audience string
	mu       sync.RWMutex
	keys     map[string]any
	fetched  time.Time
	client   *http.Client
}

func NewJWKSVerifier(jwksURL, issuer, audience string) *JWKSVerifier {
	return &JWKSVerifier{
		jwksURL:  jwksURL,
		issuer:   issuer,
		audience: audience,
		keys:     make(map[string]any),
		client:   &http.Client{Timeout: 8 * time.Second},
	}
}

func (v *JWKSVerifier) refreshKeys(ctx context.Context) error {
	if v.jwksURL == "" {
		return errors.New("SUPABASE_JWKS_URL non configurée")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, v.jwksURL, nil)
	if err != nil {
		return err
	}
	resp, err := v.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("échec récupération JWKS: statut %d", resp.StatusCode)
	}

	var set JWKS
	if err := json.NewDecoder(resp.Body).Decode(&set); err != nil {
		return err
	}

	parsed := make(map[string]any)
	for _, k := range set.Keys {
		pub, err := parseJWKPublicKey(k)
		if err == nil {
			parsed[k.Kid] = pub
		}
	}

	v.mu.Lock()
	v.keys = parsed
	v.fetched = time.Now()
	v.mu.Unlock()
	return nil
}

func parseJWKPublicKey(k JWK) (any, error) {
	switch k.Kty {
	case "EC":
		xBytes, err := base64.RawURLEncoding.DecodeString(k.X)
		if err != nil {
			return nil, err
		}
		yBytes, err := base64.RawURLEncoding.DecodeString(k.Y)
		if err != nil {
			return nil, err
		}
		var curve elliptic.Curve
		switch k.Crv {
		case "P-256":
			curve = elliptic.P256()
		case "P-384":
			curve = elliptic.P384()
		default:
			return nil, fmt.Errorf("courbe EC non supportée: %s", k.Crv)
		}
		return &ecdsa.PublicKey{
			Curve: curve,
			X:     new(big.Int).SetBytes(xBytes),
			Y:     new(big.Int).SetBytes(yBytes),
		}, nil
	case "RSA":
		nBytes, err := base64.RawURLEncoding.DecodeString(k.N)
		if err != nil {
			return nil, err
		}
		eBytes, err := base64.RawURLEncoding.DecodeString(k.E)
		if err != nil {
			return nil, err
		}
		eInt := int(new(big.Int).SetBytes(eBytes).Int64())
		return &rsa.PublicKey{
			N: new(big.Int).SetBytes(nBytes),
			E: eInt,
		}, nil
	default:
		return nil, fmt.Errorf("type JWK non supporté: %s", k.Kty)
	}
}

func (v *JWKSVerifier) VerifyToken(ctx context.Context, tokenStr string) (uuid.UUID, error) {
	parser := jwt.NewParser(
		jwt.WithValidMethods([]string{"ES256", "ES384", "RS256"}),
		jwt.WithIssuer(v.issuer),
		jwt.WithAudience(v.audience),
		jwt.WithExpirationRequired(),
	)

	tok, err := parser.Parse(tokenStr, func(t *jwt.Token) (any, error) {
		kid, _ := t.Header["kid"].(string)
		v.mu.RLock()
		key, ok := v.keys[kid]
		stale := time.Since(v.fetched) > 15*time.Minute
		v.mu.RUnlock()

		if !ok || stale {
			if err := v.refreshKeys(ctx); err != nil {
				return nil, err
			}
			v.mu.RLock()
			key, ok = v.keys[kid]
			v.mu.RUnlock()
			if !ok {
				return nil, fmt.Errorf("clé publique JWKS introuvable pour kid=%s", kid)
			}
		}
		return key, nil
	})
	if err != nil || !tok.Valid {
		return uuid.Nil, fmt.Errorf("jeton invalide: %w", err)
	}

	sub, err := tok.Claims.GetSubject()
	if err != nil || sub == "" {
		return uuid.Nil, errors.New("subject (sub) absent du jeton")
	}

	return uuid.Parse(sub)
}

// Middleware d'authentification stricte (vérification JWT + chargement rôles serveur)
func RequireAuth(verifier *JWKSVerifier, db *pgxpool.Pool) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			header := r.Header.Get("Authorization")
			if !strings.HasPrefix(header, "Bearer ") {
				platform.WriteError(w, http.StatusUnauthorized, "MISSING_TOKEN", "Authentification requise.")
				return
			}
			rawToken := strings.TrimSpace(strings.TrimPrefix(header, "Bearer "))
			userID, err := verifier.VerifyToken(r.Context(), rawToken)
			if err != nil {
				platform.WriteError(w, http.StatusUnauthorized, "INVALID_TOKEN", "Session expirée ou invalide.")
				return
			}

			var isSuspended bool
			err = db.QueryRow(r.Context(), `SELECT is_suspended FROM public.profiles WHERE id = $1`, userID).Scan(&isSuspended)
			if err != nil {
				platform.WriteError(w, http.StatusForbidden, "DB_ERROR", "Impossible de vérifier le statut du compte.")
				return
			}
			if isSuspended {
				platform.WriteError(w, http.StatusForbidden, "ACCOUNT_SUSPENDED", "Votre compte est actuellement suspendu.")
				return
			}

			roles := []string{}
			rows, err := db.Query(r.Context(), `SELECT role::text FROM public.user_roles WHERE user_id = $1`, userID)
			if err != nil {
				platform.WriteError(w, http.StatusForbidden, "DB_ERROR", "Impossible de vérifier les rôles du compte.")
				return
			}
			defer rows.Close()
			for rows.Next() {
				var roleName string
				if scanErr := rows.Scan(&roleName); scanErr == nil {
					roles = append(roles, roleName)
				}
			}

			if len(roles) == 0 {
				roles = []string{"CLIENT"} // fallback explicite si aucun rôle en base, un utilisateur de base est un client
			}

			ctx := context.WithValue(r.Context(), UserContextKey, &AuthenticatedUser{
				ID:          userID,
				Roles:       roles,
				IsSuspended: isSuspended,
			})
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func RequireAnyRole(allowed ...string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			user, ok := r.Context().Value(UserContextKey).(*AuthenticatedUser)
			if !ok || user == nil {
				platform.WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Accès non autorisé.")
				return
			}
			for _, role := range allowed {
				if user.HasRole(role) {
					next.ServeHTTP(w, r)
					return
				}
			}
			platform.WriteError(w, http.StatusForbidden, "FORBIDDEN", "Droits insuffisants pour cette action.")
		})
	}
}

func UserFromContext(ctx context.Context) (*AuthenticatedUser, bool) {
	u, ok := ctx.Value(UserContextKey).(*AuthenticatedUser)
	return u, ok && u != nil
}
