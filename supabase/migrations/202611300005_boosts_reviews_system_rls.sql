-- Migration 0005: Promotions (Boosts), Avis, Réclamations, Notifications, Paramètres, Storage, PostGIS Search RPC et RLS complet

-- Promotions (Section 10 - tarifs et durées 100% configurables)
CREATE TABLE IF NOT EXISTS public.boost_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  price_xof bigint NOT NULL CHECK (price_xof > 0),
  duration_days int NOT NULL CHECK (duration_days > 0),
  max_zones int NOT NULL DEFAULT 1 CHECK (max_zones > 0),
  visibility_rank int NOT NULL DEFAULT 1,
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.boost_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_reference text NOT NULL UNIQUE,
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.boost_plans(id),
  price_xof_snapshot bigint NOT NULL CHECK (price_xof_snapshot > 0),
  duration_days_snapshot int NOT NULL CHECK (duration_days_snapshot > 0),
  target_commune_ids uuid[] NOT NULL DEFAULT '{}',
  status public.boost_order_status NOT NULL DEFAULT 'PENDING_PAYMENT',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.boost_payment_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boost_order_id uuid NOT NULL UNIQUE REFERENCES public.boost_orders(id) ON DELETE CASCADE,
  platform_cash_record_id uuid REFERENCES public.platform_cash_records(id),
  amount_xof bigint NOT NULL CHECK (amount_xof > 0),
  recorded_by_agent_id uuid NOT NULL REFERENCES public.profiles(id),
  verified_by_admin_id uuid REFERENCES public.profiles(id),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.boost_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boost_order_id uuid NOT NULL UNIQUE REFERENCES public.boost_orders(id) ON DELETE CASCADE,
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.boost_plans(id),
  visibility_rank int NOT NULL DEFAULT 1,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  is_active boolean NOT NULL DEFAULT true,
  paused_due_to_suspension boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Avis et réputation (Section 11 - 1 seul avis par intervention clôturée)
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intervention_id uuid NOT NULL UNIQUE REFERENCES public.interventions(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.profiles(id),
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL CHECK (char_length(trim(comment)) >= 3),
  photo_urls text[] NOT NULL DEFAULT '{}',
  moderation_status text NOT NULL DEFAULT 'PUBLISHED' CHECK (moderation_status IN ('PUBLISHED', 'FLAGGED', 'HIDDEN')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.review_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL UNIQUE REFERENCES public.reviews(id) ON DELETE CASCADE,
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id),
  response_text text NOT NULL CHECK (char_length(trim(response_text)) >= 2),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.review_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  reported_by uuid NOT NULL REFERENCES public.profiles(id),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DISMISSED', 'ACTION_TAKEN')),
  resolved_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Assistance & Réclamations
CREATE TABLE IF NOT EXISTS public.complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code text NOT NULL UNIQUE,
  intervention_id uuid REFERENCES public.interventions(id) ON DELETE SET NULL,
  opened_by uuid NOT NULL REFERENCES public.profiles(id),
  against_user_id uuid REFERENCES public.profiles(id),
  subject text NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
  assigned_to uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.complaint_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id uuid NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id),
  message_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reported_user_id uuid NOT NULL REFERENCES public.profiles(id),
  reported_by uuid NOT NULL REFERENCES public.profiles(id),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'REVIEWED', 'DISMISSED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Système & Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  entity_type text,
  entity_id uuid,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  in_app_enabled boolean NOT NULL DEFAULT true,
  realtime_enabled boolean NOT NULL DEFAULT true,
  push_enabled boolean NOT NULL DEFAULT false,
  email_enabled boolean NOT NULL DEFAULT false,
  sms_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  description text,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES public.profiles(id),
  actor_role public.app_role NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  before_state jsonb,
  after_state jsonb,
  ip_inet inet,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Recherche géographique PostGIS (ne retourne QUE les pros validés, actifs, non suspendus)
-- Le boost sponsorisé améliore l'ordre SANS jamais contourner le filtre géo ou disponibilité.
CREATE OR REPLACE FUNCTION public.search_professionals_nearby(
  p_lat double precision,
  p_lng double precision,
  p_radius_km numeric DEFAULT 15,
  p_category_id uuid DEFAULT NULL,
  p_commune_id uuid DEFAULT NULL,
  p_available_now_only boolean DEFAULT false,
  p_min_rating numeric DEFAULT 0
)
RETURNS TABLE (
  professional_id uuid,
  business_name text,
  category_id uuid,
  commune_id uuid,
  distance_km numeric,
  rating_avg numeric,
  reviews_count int,
  is_available_now boolean,
  is_sponsored boolean,
  visibility_rank int,
  is_demo_data boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH origin AS (
    SELECT ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography AS pt
  )
  SELECT
    pp.id AS professional_id,
    pp.business_name,
    pp.primary_category_id AS category_id,
    pp.commune_id,
    ROUND((ST_Distance(pp.base_location, origin.pt) / 1000.0)::numeric, 2) AS distance_km,
    pp.rating_avg,
    pp.reviews_count,
    pp.is_available_now,
    EXISTS (
      SELECT 1 FROM public.boost_subscriptions bs
      WHERE bs.professional_id = pp.id
        AND bs.is_active = true
        AND bs.paused_due_to_suspension = false
        AND bs.starts_at <= now()
        AND bs.ends_at > now()
    ) AS is_sponsored,
    COALESCE((
      SELECT MAX(bs.visibility_rank) FROM public.boost_subscriptions bs
      WHERE bs.professional_id = pp.id
        AND bs.is_active = true
        AND bs.paused_due_to_suspension = false
        AND bs.starts_at <= now()
        AND bs.ends_at > now()
    ), 0) AS visibility_rank,
    pp.is_demo_data
  FROM public.professional_profiles pp
  JOIN public.profiles pr ON pr.id = pp.user_id
  CROSS JOIN origin
  WHERE pp.verification_status = 'APPROVED'
    AND pr.is_active = true
    AND pr.is_suspended = false
    AND ST_DWithin(pp.base_location, origin.pt, (LEAST(p_radius_km, pp.service_radius_km) * 1000.0))
    AND (p_category_id IS NULL OR pp.primary_category_id = p_category_id)
    AND (p_commune_id IS NULL OR pp.commune_id = p_commune_id OR EXISTS (
      SELECT 1 FROM public.professional_service_areas psa
      WHERE psa.professional_id = pp.id AND psa.commune_id = p_commune_id
    ))
    AND (NOT p_available_now_only OR pp.is_available_now = true)
    AND pp.rating_avg >= p_min_rating
  ORDER BY is_sponsored DESC, visibility_rank DESC, distance_km ASC, pp.rating_avg DESC;
$$;

-- Buckets Supabase Storage (Section 4.4)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('professional-portfolio', 'professional-portfolio', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('service-images', 'service-images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('intervention-attachments', 'intervention-attachments', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('identity-documents', 'identity-documents', false, 10485760, ARRAY['image/jpeg', 'image/png', 'application/pdf']),
  ('payment-receipts', 'payment-receipts', false, 10485760, ARRAY['image/jpeg', 'image/png', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) OBLIGATOIRE SUR TOUTES LES TABLES EXPOSÉES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.neighborhoods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.geographic_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_verification_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_service_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_post_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intervention_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intervention_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intervention_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intervention_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intervention_quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intervention_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_payment_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_payment_disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_cash_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boost_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boost_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boost_payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boost_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles : chaque utilisateur lit/modifie son propre profil ; staff autorisé
CREATE POLICY profiles_self_or_staff_select ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_platform_staff(auth.uid()));
CREATE POLICY profiles_self_update ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- User Roles : lecture de ses propres rôles uniquement (pas d'auto-attribution)
CREATE POLICY user_roles_self_select ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'SUPER_ADMIN'));

-- Référentiels publics en lecture (géographie, catégories, formules boost actives)
CREATE POLICY public_read_countries ON public.countries FOR SELECT USING (is_active = true OR public.is_platform_staff(auth.uid()));
CREATE POLICY public_read_districts ON public.districts FOR SELECT USING (is_active = true OR public.is_platform_staff(auth.uid()));
CREATE POLICY public_read_cities ON public.cities FOR SELECT USING (is_active = true OR public.is_platform_staff(auth.uid()));
CREATE POLICY public_read_communes ON public.communes FOR SELECT USING (is_active = true OR public.is_platform_staff(auth.uid()));
CREATE POLICY public_read_neighborhoods ON public.neighborhoods FOR SELECT USING (is_active = true OR public.is_platform_staff(auth.uid()));
CREATE POLICY public_read_categories ON public.service_categories FOR SELECT USING (is_active = true OR public.is_platform_staff(auth.uid()));
CREATE POLICY public_read_subcategories ON public.service_subcategories FOR SELECT USING (is_active = true OR public.is_platform_staff(auth.uid()));
CREATE POLICY public_read_boost_plans ON public.boost_plans FOR SELECT USING (is_active = true OR public.is_platform_staff(auth.uid()));

-- Professionnels : seuls les profils APPROVED sont visibles publiquement ; le pro voit et modifie son propre dossier (hors statut de validation)
CREATE POLICY prof_select_policy ON public.professional_profiles
  FOR SELECT USING (
    verification_status = 'APPROVED'
    OR user_id = auth.uid()
    OR public.is_platform_staff(auth.uid())
  );
CREATE POLICY prof_update_self ON public.professional_profiles
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Documents d'identité : strictement privés (propriétaire ou staff)
CREATE POLICY prof_docs_private_select ON public.professional_documents
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.professional_profiles pp WHERE pp.id = professional_id AND pp.user_id = auth.uid())
    OR public.is_platform_staff(auth.uid())
  );

-- Services & publications publics pour pros approuvés
CREATE POLICY prof_services_select ON public.professional_services
  FOR SELECT USING (
    (is_active = true AND moderation_status = 'APPROVED' AND EXISTS (
      SELECT 1 FROM public.professional_profiles pp WHERE pp.id = professional_id AND pp.verification_status = 'APPROVED'
    ))
    OR EXISTS (SELECT 1 FROM public.professional_profiles pp WHERE pp.id = professional_id AND pp.user_id = auth.uid())
    OR public.is_platform_staff(auth.uid())
  );

CREATE POLICY prof_posts_select ON public.professional_posts
  FOR SELECT USING (
    (is_published = true AND EXISTS (
      SELECT 1 FROM public.professional_profiles pp WHERE pp.id = professional_id AND pp.verification_status = 'APPROVED'
    ))
    OR EXISTS (SELECT 1 FROM public.professional_profiles pp WHERE pp.id = professional_id AND pp.user_id = auth.uid())
    OR public.is_platform_staff(auth.uid())
  );

-- Favoris client
CREATE POLICY client_favorites_self ON public.client_favorites
  FOR ALL USING (client_id = auth.uid()) WITH CHECK (client_id = auth.uid());

-- Interventions : accessibles uniquement au client propriétaire, au pro affecté/sollicité, ou au staff
CREATE POLICY interventions_access ON public.interventions
  FOR SELECT USING (
    client_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.professional_profiles pp WHERE pp.id = professional_id AND pp.user_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.intervention_assignments ia
      JOIN public.professional_profiles pp ON pp.id = ia.professional_id
      WHERE ia.intervention_id = id AND pp.user_id = auth.uid()
    )
    OR public.is_platform_staff(auth.uid())
  );

-- Tracking GPS : visible par le client uniquement après affectation et pendant EN_ROUTE / ARRIVED
CREATE POLICY location_sessions_access ON public.location_sessions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.professional_profiles pp WHERE pp.id = professional_id AND pp.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.interventions i
      WHERE i.id = intervention_id
        AND i.client_id = auth.uid()
        AND i.status IN ('ACCEPTED', 'EN_ROUTE', 'ARRIVED')
    )
    OR public.is_platform_staff(auth.uid())
  );

-- Notifications : strictement personnelles
CREATE POLICY notifications_self ON public.notifications
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY notifications_self_update ON public.notifications
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Avis publiés visibles par tous ; rédaction réservée au client de l'intervention CLOSED
CREATE POLICY reviews_public_select ON public.reviews
  FOR SELECT USING (moderation_status = 'PUBLISHED' OR client_id = auth.uid() OR public.is_platform_staff(auth.uid()));

-- Audit logs : SuperAdmin / Admin uniquement
CREATE POLICY audit_logs_admin_only ON public.admin_audit_logs
  FOR SELECT USING (public.has_role(auth.uid(), 'SUPER_ADMIN') OR public.has_role(auth.uid(), 'ADMIN'));
