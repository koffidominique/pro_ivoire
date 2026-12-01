-- Migration 0001: Extensions PostGIS, types énumérés et tables Auth/RBAC
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Rôles applicatifs (Section 6)
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM (
    'CLIENT',
    'PROFESSIONAL',
    'SUPER_ADMIN',
    'ADMIN',
    'MODERATOR',
    'CASHIER'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Statuts de validation professionnelle (Section 6.2.2)
DO $$ BEGIN
  CREATE TYPE public.professional_status AS ENUM (
    'DRAFT',
    'PENDING_REVIEW',
    'UNDER_REVIEW',
    'APPROVED',
    'REJECTED',
    'SUSPENDED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Workflow strict d'intervention (Section 8)
DO $$ BEGIN
  CREATE TYPE public.intervention_status AS ENUM (
    'DRAFT',
    'SUBMITTED',
    'SEARCHING',
    'OFFERED',
    'ACCEPTED',
    'EN_ROUTE',
    'ARRIVED',
    'DIAGNOSIS',
    'QUOTE_PENDING',
    'QUOTE_ACCEPTED',
    'IN_PROGRESS',
    'COMPLETED_PENDING_CONFIRMATION',
    'PAYMENT_REPORTED',
    'CLOSED',
    'DECLINED',
    'EXPIRED',
    'CANCELLED',
    'QUOTE_REJECTED',
    'DISPUTED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Statuts paiement espèces uniquement (Section 9)
DO $$ BEGIN
  CREATE TYPE public.cash_payment_status AS ENUM (
    'NOT_REPORTED',
    'REPORTED_BY_PROFESSIONAL',
    'CONFIRMED_BY_CLIENT',
    'DISPUTED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Statuts commandes boost (Section 10)
DO $$ BEGIN
  CREATE TYPE public.boost_order_status AS ENUM (
    'PENDING_PAYMENT',
    'CASH_RECORDED',
    'VERIFIED',
    'ACTIVE',
    'EXPIRED',
    'CANCELLED',
    'REJECTED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.pricing_type AS ENUM ('FIXED', 'INDICATIVE', 'ON_QUOTE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Fonction utilitaire updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Table profiles liée à auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone_e164 text NOT NULL UNIQUE CHECK (phone_e164 ~ '^\+225[0-9]{8,10}$'),
  email text,
  first_name text NOT NULL CHECK (char_length(trim(first_name)) >= 2),
  last_name text NOT NULL CHECK (char_length(trim(last_name)) >= 2),
  avatar_url text,
  preferred_language text NOT NULL DEFAULT 'fr',
  is_active boolean NOT NULL DEFAULT true,
  is_suspended boolean NOT NULL DEFAULT false,
  suspension_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  assigned_by uuid REFERENCES public.profiles(id),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role public.app_role NOT NULL,
  domain text NOT NULL,
  action text NOT NULL,
  allowed boolean NOT NULL DEFAULT true,
  UNIQUE (role, domain, action)
);

CREATE TABLE IF NOT EXISTS public.admin_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  admin_role public.app_role NOT NULL CHECK (admin_role IN ('SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'CASHIER')),
  department text,
  invited_by uuid REFERENCES public.profiles(id),
  bootstrap_verified boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  last_active_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_sessions_metadata (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_type text,
  app_channel text CHECK (app_channel IN ('WEB', 'PWA', 'CAPACITOR_ANDROID', 'CAPACITOR_IOS')),
  ip_inet inet,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_phone ON public.profiles(phone_e164);

-- Fonctions helpers pour RLS (SECURITY DEFINER pour éviter récursion)
CREATE OR REPLACE FUNCTION public.has_role(target_user uuid, target_role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = target_user AND role = target_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_platform_staff(target_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = target_user
      AND role IN ('SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'CASHIER')
  );
$$;
