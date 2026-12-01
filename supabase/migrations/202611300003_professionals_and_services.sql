-- Migration 0003: Profils professionnels, justificatifs, services, zones, disponibilités et publications

CREATE TABLE IF NOT EXISTS public.professional_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_name text NOT NULL CHECK (char_length(trim(business_name)) >= 2),
  primary_category_id uuid NOT NULL REFERENCES public.service_categories(id),
  years_experience int NOT NULL DEFAULT 0 CHECK (years_experience >= 0 AND years_experience <= 70),
  bio text,
  qualifications text,
  commune_id uuid NOT NULL REFERENCES public.communes(id),
  neighborhood_id uuid REFERENCES public.neighborhoods(id),
  reference_address text NOT NULL,
  base_location geography(Point, 4326) NOT NULL,
  service_radius_km numeric(5,2) NOT NULL DEFAULT 10.0 CHECK (service_radius_km >= 1 AND service_radius_km <= 100),
  verification_status public.professional_status NOT NULL DEFAULT 'DRAFT',
  is_available_now boolean NOT NULL DEFAULT false,
  accepts_appointments boolean NOT NULL DEFAULT true,
  accepts_urgent boolean NOT NULL DEFAULT false,
  temporary_unavailable_until timestamptz,
  rating_avg numeric(3,2) NOT NULL DEFAULT 0.00,
  reviews_count int NOT NULL DEFAULT 0,
  completed_interventions_count int NOT NULL DEFAULT 0,
  profile_views_count int NOT NULL DEFAULT 0,
  is_demo_data boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  verified_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_professional_profiles_updated_at
  BEFORE UPDATE ON public.professional_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_prof_base_location_gist ON public.professional_profiles USING GIST (base_location);
CREATE INDEX IF NOT EXISTS idx_prof_status_category ON public.professional_profiles(verification_status, primary_category_id, commune_id);

CREATE TABLE IF NOT EXISTS public.professional_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  document_type text NOT NULL CHECK (document_type IN ('CNI', 'PASSEPORT', 'ATTESTATION_METIER', 'REGISTRE_COMMERCE', 'AUTRE')),
  storage_bucket text NOT NULL DEFAULT 'identity-documents',
  storage_path text NOT NULL,
  mime_type text NOT NULL,
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  review_status text NOT NULL DEFAULT 'PENDING' CHECK (review_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewer_notes text,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.professional_verification_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  previous_status public.professional_status,
  new_status public.professional_status NOT NULL,
  reason text,
  actor_id uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.professional_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  subcategory_id uuid NOT NULL REFERENCES public.service_subcategories(id) ON DELETE CASCADE,
  UNIQUE (professional_id, subcategory_id)
);

CREATE TABLE IF NOT EXISTS public.professional_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.service_categories(id),
  subcategory_id uuid REFERENCES public.service_subcategories(id),
  title text NOT NULL CHECK (char_length(trim(title)) >= 3),
  description text NOT NULL,
  pricing_type public.pricing_type NOT NULL DEFAULT 'INDICATIVE',
  price_xof bigint CHECK (price_xof IS NULL OR price_xof >= 0),
  estimated_duration_minutes int CHECK (estimated_duration_minutes IS NULL OR estimated_duration_minutes > 0),
  covered_area_summary text,
  cover_image_url text,
  is_active boolean NOT NULL DEFAULT true,
  moderation_status text NOT NULL DEFAULT 'APPROVED' CHECK (moderation_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_professional_services_updated_at
  BEFORE UPDATE ON public.professional_services
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.professional_service_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  commune_id uuid NOT NULL REFERENCES public.communes(id) ON DELETE CASCADE,
  neighborhood_id uuid REFERENCES public.neighborhoods(id) ON DELETE SET NULL,
  UNIQUE (professional_id, commune_id, neighborhood_id)
);

CREATE TABLE IF NOT EXISTS public.professional_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL CHECK (end_time > start_time),
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE (professional_id, day_of_week)
);

CREATE TABLE IF NOT EXISTS public.professional_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  post_type text NOT NULL CHECK (post_type IN ('REALISATION', 'AVANT_APRES', 'CHANTIER', 'OFFRE_COMMERCIALE', 'SPECIALITE')),
  title text NOT NULL CHECK (char_length(trim(title)) >= 3),
  content text NOT NULL,
  category_id uuid REFERENCES public.service_categories(id),
  commune_id uuid REFERENCES public.communes(id),
  inquiries_count int NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.professional_post_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.professional_posts(id) ON DELETE CASCADE,
  media_role text NOT NULL DEFAULT 'GALLERY' CHECK (media_role IN ('GALLERY', 'BEFORE', 'AFTER')),
  storage_path text NOT NULL,
  public_url text NOT NULL,
  display_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.client_favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  professional_id uuid NOT NULL REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, professional_id)
);
