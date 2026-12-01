-- Migration 0004: Interventions, affectation atomique, devis, géolocalisation GPS et paiements en espèces uniquement

CREATE TABLE IF NOT EXISTS public.interventions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code text NOT NULL UNIQUE,
  client_id uuid NOT NULL REFERENCES public.profiles(id),
  professional_id uuid REFERENCES public.professional_profiles(id),
  category_id uuid NOT NULL REFERENCES public.service_categories(id),
  service_id uuid REFERENCES public.professional_services(id),
  title text NOT NULL,
  description text NOT NULL,
  is_urgent boolean NOT NULL DEFAULT false,
  scheduled_at timestamptz,
  commune_id uuid NOT NULL REFERENCES public.communes(id),
  neighborhood_id uuid REFERENCES public.neighborhoods(id),
  address_text text NOT NULL,
  location_point geography(Point, 4326) NOT NULL,
  status public.intervention_status NOT NULL DEFAULT 'SUBMITTED',
  final_amount_xof bigint CHECK (final_amount_xof IS NULL OR final_amount_xof >= 0),
  cancellation_reason text,
  is_demo_data boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_interventions_updated_at
  BEFORE UPDATE ON public.interventions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_interventions_location_gist ON public.interventions USING GIST (location_point);
CREATE INDEX IF NOT EXISTS idx_interventions_client ON public.interventions(client_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_interventions_pro ON public.interventions(professional_id, status, created_at DESC);

-- Garantit l'absence de double affectation active sur une même intervention
CREATE TABLE IF NOT EXISTS public.intervention_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intervention_id uuid NOT NULL REFERENCES public.interventions(id) ON DELETE CASCADE,
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  assignment_status text NOT NULL DEFAULT 'OFFERED' CHECK (assignment_status IN ('OFFERED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'RELEASED')),
  offered_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  expires_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_intervention_single_accepted
  ON public.intervention_assignments(intervention_id)
  WHERE assignment_status = 'ACCEPTED';

CREATE TABLE IF NOT EXISTS public.intervention_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intervention_id uuid NOT NULL REFERENCES public.interventions(id) ON DELETE CASCADE,
  from_status public.intervention_status,
  to_status public.intervention_status NOT NULL,
  changed_by uuid NOT NULL REFERENCES public.profiles(id),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.intervention_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intervention_id uuid NOT NULL REFERENCES public.interventions(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id),
  storage_path text NOT NULL,
  caption text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Devis versionnés et immuables dès acceptation (Section 8)
CREATE TABLE IF NOT EXISTS public.intervention_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intervention_id uuid NOT NULL REFERENCES public.interventions(id) ON DELETE CASCADE,
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id),
  version_number int NOT NULL DEFAULT 1,
  labor_xof bigint NOT NULL DEFAULT 0 CHECK (labor_xof >= 0),
  materials_xof bigint NOT NULL DEFAULT 0 CHECK (materials_xof >= 0),
  travel_xof bigint NOT NULL DEFAULT 0 CHECK (travel_xof >= 0),
  other_fees_xof bigint NOT NULL DEFAULT 0 CHECK (other_fees_xof >= 0),
  total_xof bigint GENERATED ALWAYS AS (labor_xof + materials_xof + travel_xof + other_fees_xof) STORED,
  estimated_duration_minutes int NOT NULL CHECK (estimated_duration_minutes > 0),
  terms_notes text,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'SUPERSEDED')),
  responded_at timestamptz,
  responded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (intervention_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.intervention_quote_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES public.intervention_quotes(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('LABOR', 'MATERIALS', 'TRAVEL', 'OTHER')),
  label text NOT NULL,
  quantity numeric(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price_xof bigint NOT NULL CHECK (unit_price_xof >= 0),
  line_total_xof bigint NOT NULL CHECK (line_total_xof >= 0)
);

CREATE TABLE IF NOT EXISTS public.intervention_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intervention_id uuid NOT NULL REFERENCES public.interventions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  consent_type text NOT NULL CHECK (consent_type IN ('GPS_SHARING', 'TERMS_OF_SERVICE', 'SUPPLEMENT_AGREEMENT')),
  granted boolean NOT NULL DEFAULT true,
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

-- Géolocalisation en direct (Section 7)
CREATE TABLE IF NOT EXISTS public.location_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intervention_id uuid NOT NULL UNIQUE REFERENCES public.interventions(id) ON DELETE CASCADE,
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id),
  is_active boolean NOT NULL DEFAULT true,
  last_point geography(Point, 4326),
  last_heading numeric(5,2),
  last_speed_mps numeric(6,2),
  last_recorded_at timestamptz,
  started_at timestamptz NOT NULL DEFAULT now(),
  stopped_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.location_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.location_sessions(id) ON DELETE CASCADE,
  intervention_id uuid NOT NULL REFERENCES public.interventions(id) ON DELETE CASCADE,
  point geography(Point, 4326) NOT NULL,
  accuracy_meters numeric(7,2),
  speed_mps numeric(6,2),
  heading numeric(5,2),
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_location_events_session_time ON public.location_events(session_id, recorded_at DESC);

-- Politique de rétention automatique des traces GPS (> 30 jours après clôture)
CREATE OR REPLACE FUNCTION public.cleanup_old_location_events(retention_days int DEFAULT 30)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deleted_count int;
BEGIN
  DELETE FROM public.location_events le
  USING public.location_sessions ls
  WHERE le.session_id = ls.id
    AND ls.is_active = false
    AND le.recorded_at < (now() - make_interval(days => retention_days));
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

-- Paiements en espèces UNIQUEMENT (Section 9)
CREATE TABLE IF NOT EXISTS public.cash_payment_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intervention_id uuid NOT NULL UNIQUE REFERENCES public.interventions(id) ON DELETE CASCADE,
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id),
  client_id uuid NOT NULL REFERENCES public.profiles(id),
  payment_method text NOT NULL DEFAULT 'CASH_ONLY' CHECK (payment_method = 'CASH_ONLY'),
  expected_amount_xof bigint NOT NULL CHECK (expected_amount_xof >= 0),
  reported_amount_xof bigint NOT NULL CHECK (reported_amount_xof >= 0),
  is_partial boolean NOT NULL DEFAULT false,
  status public.cash_payment_status NOT NULL DEFAULT 'NOT_REPORTED',
  reported_by_pro_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_cash_payment_records_updated_at
  BEFORE UPDATE ON public.cash_payment_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cash_payment_confirmations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cash_payment_id uuid NOT NULL REFERENCES public.cash_payment_records(id) ON DELETE CASCADE,
  confirmed_by_client_id uuid NOT NULL REFERENCES public.profiles(id),
  confirmed_amount_xof bigint NOT NULL CHECK (confirmed_amount_xof >= 0),
  receipt_storage_path text,
  confirmed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.cash_payment_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cash_payment_id uuid NOT NULL REFERENCES public.cash_payment_records(id) ON DELETE CASCADE,
  opened_by uuid NOT NULL REFERENCES public.profiles(id),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'UNDER_REVIEW', 'RESOLVED')),
  resolution_notes text,
  resolved_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

-- Registre comptable indépendant de la plateforme (Section 9 & 23.12)
CREATE TABLE IF NOT EXISTS public.platform_cash_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number text NOT NULL UNIQUE,
  source_type text NOT NULL CHECK (source_type IN ('BOOST_ORDER', 'SUBSCRIPTION', 'ADJUSTMENT')),
  source_id uuid NOT NULL,
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id),
  amount_xof bigint NOT NULL CHECK (amount_xof > 0),
  payment_method text NOT NULL DEFAULT 'CASH_ONLY' CHECK (payment_method = 'CASH_ONLY'),
  collected_by_agent_id uuid NOT NULL REFERENCES public.profiles(id),
  receipt_storage_path text,
  collected_at timestamptz NOT NULL DEFAULT now(),
  verified_by_admin_id uuid REFERENCES public.profiles(id),
  verified_at timestamptz,
  notes text
);
