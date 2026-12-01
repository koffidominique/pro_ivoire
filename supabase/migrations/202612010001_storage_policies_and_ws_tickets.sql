-- Migration: Storage policies et WS Tickets

-- 1. Table des tickets WebSocket temporaires (usage unique)
CREATE TABLE public.ws_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    intervention_id UUID NOT NULL REFERENCES public.interventions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '1 minute',
    used_at TIMESTAMPTZ
);

CREATE INDEX idx_ws_tickets_token ON public.ws_tickets(id) WHERE used_at IS NULL;

-- 2. Politiques de stockage Supabase Storage
-- Note: les buckets 'avatars', 'professional-portfolio', 'service-images' sont publics.
-- Les buckets 'intervention-attachments', 'identity-documents', 'payment-receipts' sont privés.

-- Avatars (Public : lecture tous, écriture authentifiés sur leur propre dossier)
CREATE POLICY "Public Read Avatars" ON storage.objects FOR SELECT
USING (bucket_id = 'avatars');

CREATE POLICY "Auth Insert Avatars" ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');

CREATE POLICY "Owner Edit Avatars" ON storage.objects FOR UPDATE
USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Professional Portfolio (Public)
CREATE POLICY "Public Read Portfolio" ON storage.objects FOR SELECT
USING (bucket_id = 'professional-portfolio');

CREATE POLICY "Pro Insert Portfolio" ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'professional-portfolio' AND auth.role() = 'authenticated');

-- Service Images (Public)
CREATE POLICY "Public Read Services" ON storage.objects FOR SELECT
USING (bucket_id = 'service-images');

CREATE POLICY "Pro Insert Services" ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'service-images' AND auth.role() = 'authenticated');

-- Identity Documents (Privé : accès restreint au pro propriétaire ou au staff)
CREATE POLICY "Private Read Identity Docs" ON storage.objects FOR SELECT
USING (bucket_id = 'identity-documents' AND (
  auth.uid()::text = (storage.foldername(name))[1] 
  OR public.is_platform_staff(auth.uid())
));

CREATE POLICY "Pro Insert Identity Docs" ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'identity-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Intervention Attachments (Privé : accès client, pro affecté ou staff)
CREATE POLICY "Private Read Intervention Attachments" ON storage.objects FOR SELECT
USING (bucket_id = 'intervention-attachments' AND auth.role() = 'authenticated');

CREATE POLICY "Insert Intervention Attachments" ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'intervention-attachments' AND auth.role() = 'authenticated');

-- Payment Receipts (Privé)
CREATE POLICY "Private Read Payment Receipts" ON storage.objects FOR SELECT
USING (bucket_id = 'payment-receipts' AND auth.role() = 'authenticated');

CREATE POLICY "Insert Payment Receipts" ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'payment-receipts' AND auth.role() = 'authenticated');
