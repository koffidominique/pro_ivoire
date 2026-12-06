-- Telegram customer assistant: durable conversations, idempotent webhook updates and qualified leads.
CREATE TABLE IF NOT EXISTS public.telegram_conversations (
  chat_id bigint PRIMARY KEY,
  telegram_user_id bigint NOT NULL,
  state text NOT NULL DEFAULT 'IDLE' CHECK (state IN ('IDLE','WAIT_CATEGORY','WAIT_DESCRIPTION','WAIT_LOCATION')),
  category_id uuid REFERENCES public.service_categories(id) ON DELETE SET NULL,
  description text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.telegram_updates (
  update_id bigint PRIMARY KEY,
  processing boolean NOT NULL DEFAULT true,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_telegram_updates_created ON public.telegram_updates(created_at);

CREATE TABLE IF NOT EXISTS public.telegram_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code text NOT NULL UNIQUE,
  telegram_update_id bigint NOT NULL UNIQUE,
  telegram_user_id bigint NOT NULL,
  chat_id bigint NOT NULL,
  first_name text NOT NULL DEFAULT '',
  username text,
  category_id uuid NOT NULL REFERENCES public.service_categories(id),
  description text NOT NULL,
  location_point geography(Point,4326) NOT NULL,
  status text NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','QUALIFIED','CONVERTED','CLOSED')),
  linked_client_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_telegram_leads_status_created ON public.telegram_leads(status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_telegram_leads_location ON public.telegram_leads USING GIST(location_point);

-- These records are written only by the trusted Go API using its server-side database connection.
ALTER TABLE public.telegram_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_leads ENABLE ROW LEVEL SECURITY;
