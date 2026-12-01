# Documentation Technique & Déploiement — IvoirePro Services CI

## 1. Architecture Globale
- **Frontend Web & PWA** : React 19 + TypeScript + Vite + Tailwind CSS v4 + TanStack Query + Zustand + React Hook Form + Zod + `@vis.gl/react-google-maps` + `@supabase/supabase-js`.
- **Mobile Professionnel** : Empaquetage Capacitor (`apps/professional-mobile/`) avec plugin natif de géolocalisation en arrière-plan (`@capacitor-community/background-geolocation`). La PWA seule ne garantit pas le suivi GPS lorsque l'OS mobile suspend le navigateur.
- **Backend Métier Unique** : Golang (`backend/go-api/`) avec Chi, pgx/v5, vérification cryptographique JWKS des JWT Supabase, machine à états stricte (14 statuts d'intervention), affectation atomique (`SERIALIZABLE` + index partiel unique), WebSocket GPS temps réel avec anti-usurpation et limitation de débit.
- **Cloud & Données** : Supabase (PostgreSQL + PostGIS `geography(Point, 4326)`, Supabase Auth avec indicatif `+225`, 6 buckets Storage privés/publics, Supabase Realtime, migrations SQL versionnées et RLS strict sur toutes les tables).

## 2. Règles Métier Non Négociables
1. **Paiements en espèces uniquement (`CASH_ONLY`)** : Aucun module de paiement en ligne ou Mobile Money (Orange Money, MTN Money, Wave, carte bancaire). Le professionnel déclare l'encaissement et le client confirme.
2. **Registres financiers séparés** : `cash_payment_records` (client ↔ pro) est strictement indépendant de `platform_cash_records` (boosts/abonnements ↔ plateforme).
3. **Validation professionnelle stricte** : Un compte `PENDING_REVIEW` / `UNDER_REVIEW` / `SUSPENDED` n'apparaît jamais dans la recherche publique.
4. **Boosts payés en espèces** : Aucune promotion activée sans encaissement enregistré et validé par SuperAdmin ; le sponsoring ne contourne ni la distance ni la disponibilité.

## 3. Mise en Route Rapide
1. **Base Supabase** :
   ```bash
   supabase start # ou liaison à votre projet Supabase Cloud
   supabase db push
   psql "$SUPABASE_DATABASE_URL" -f supabase/seed.sql
   psql "$SUPABASE_DATABASE_URL" -f supabase/tests/rls_and_postgis_test.sql
   ```
2. **Backend Go** :
   ```bash
   cd backend/go-api
   go test ./...
   go run ./cmd/api
   ```
3. **Frontend React / PWA** :
   Configurer `.env` à partir de `.env.example` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_BASE_URL`, `VITE_GOOGLE_MAPS_API_KEY`), puis :
   ```bash
   npm install
   npm run dev
   ```
4. **Capacitor Mobile (Appareil réel Android / iOS)** :
   Voir `apps/professional-mobile/capacitor.config.ts` et tester impérativement le suivi GPS écran verrouillé / application minimisée sur un appareil physique Android et iOS.
