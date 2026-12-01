# IvoirePro Services — Marketplace Multi-Espaces (Côte d'Ivoire)

Plateforme de mise en relation entre clients et artisans/techniciens vérifiés (lancement à Abidjan, extensible à toutes les villes de Côte d'Ivoire).

- **Langue & localisation** : Français (`fr`), indicatif `+225`, devise **FCFA (`XOF`)**, fuseau **`Africa/Abidjan`**.
- **Règlement** : **Espèces uniquement (`CASH_ONLY`)** entre client et professionnel après validation d'un devis chiffré. Comptabilité des boosts plateforme séparée dans `platform_cash_records`.
- **Suivi GPS & Cartographie** : Google Maps Platform (`@vis.gl/react-google-maps` + Places `AutocompleteSuggestion` + `Route.computeRoutes`), suivi temps réel via WebSocket Go et pont natif Capacitor (`apps/professional-mobile`).

## Architecture du dépôt

- `/` (Frontend React 19 + Vite + Tailwind CSS v4 + PWA) : Espace Client, Espace Professionnel (onboarding 4 étapes + gestion complète) et Espace SuperAdmin.
- `/backend/go-api/` : Backend HTTP REST + WebSocket en Go (`net/http`, `pgx/v5`, `coder/websocket`, vérification JWT JWKS Supabase).
- `/supabase/` : Migrations PostgreSQL + PostGIS, RLS multi-rôles, seeds Abidjan/Yamoussoukro/Bouaké, et tests SQL (`supabase/tests/rls_and_postgis_test.sql`).
- `/apps/professional-mobile/` : Configuration Capacitor Android/iOS et tracker GPS natif en arrière-plan.
- `/docs/` : Contrat OpenAPI (`openapi.yaml`) et note d'architecture (`architecture.md`).

## Configuration et exécution

### 1. Frontend Web / PWA
```bash
npm install
npm run dev
```

### 2. Tests & vérification TypeScript / Build
```bash
npx vitest run
npm run lint
npm run build
```

### 3. Supabase & Backend Go (environnement avec Docker / Go 1.23+ / Supabase CLI)
1. Copier `.env.example` et renseigner vos secrets serveur (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_DATABASE_URL`, `SUPERADMIN_BOOTSTRAP_TOKEN`, `GOOGLE_MAPS_SERVER_KEY`) et variables publiques client (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_GOOGLE_MAPS_API_KEY`, `VITE_API_BASE_URL`, `VITE_WS_BASE_URL`).
2. Appliquer les migrations SQL Supabase :
```bash
supabase db push
```
3. Lancer les tests Go et démarrer l'API Go :
```bash
cd backend/go-api
go test ./...
go run ./cmd/api
```
Ou via Docker Compose :
```bash
docker compose up --build
```
