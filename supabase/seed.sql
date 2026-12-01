-- Données initiales reproductibles (Côte d'Ivoire - Abidjan et extension nationale)
-- NOTE: Aucun mot de passe administrateur en dur ici. Le premier SuperAdmin est initialisé via bootstrap sécurisé.

-- 1. Pays, Districts, Villes, Communes d'Abidjan et Quartiers
WITH ci AS (
  INSERT INTO public.countries (iso_code, name, phone_prefix, currency_code, timezone)
  VALUES ('CI', 'Côte d''Ivoire', '+225', 'XOF', 'Africa/Abidjan')
  ON CONFLICT (iso_code) DO UPDATE SET name = EXCLUDED.name
  RETURNING id
),
dist_abj AS (
  INSERT INTO public.districts (country_id, name, slug)
  SELECT id, 'District Autonome d''Abidjan', 'district-abidjan' FROM ci
  ON CONFLICT (country_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id
),
dist_yakro AS (
  INSERT INTO public.districts (country_id, name, slug)
  SELECT id, 'District Autonome de Yamoussoukro', 'district-yamoussoukro' FROM ci
  ON CONFLICT (country_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id
),
city_abj AS (
  INSERT INTO public.cities (district_id, name, slug, center_point, default_radius_km)
  SELECT id, 'Abidjan', 'abidjan', ST_SetSRID(ST_MakePoint(-4.0083, 5.3600), 4326)::geography, 20.0 FROM dist_abj
  ON CONFLICT (district_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id
)
INSERT INTO public.communes (city_id, name, slug, center_point, display_order)
SELECT city_abj.id, v.name, v.slug, ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography, v.ord
FROM city_abj,
(VALUES
  ('Cocody', 'cocody', -3.9810, 5.3544, 1),
  ('Plateau', 'plateau', -4.0203, 5.3236, 2),
  ('Marcory', 'marcory', -3.9896, 5.3025, 3),
  ('Yopougon', 'yopougon', -4.0757, 5.3490, 4),
  ('Treichville', 'treichville', -4.0046, 5.2974, 5),
  ('Koumassi', 'koumassi', -3.9636, 5.2921, 6),
  ('Port-Bouët', 'port-bouet', -3.9301, 5.2584, 7),
  ('Adjamé', 'adjame', -4.0226, 5.3574, 8),
  ('Abobo', 'abobo', -4.0176, 5.4209, 9),
  ('Attécoubé', 'attecoube', -4.0419, 5.3358, 10),
  ('Bingerville', 'bingerville', -3.8913, 5.3556, 11),
  ('Anyama', 'anyama', -4.0517, 5.4946, 12),
  ('Songon', 'songon', -4.2481, 5.3186, 13)
) AS v(name, slug, lng, lat, ord)
ON CONFLICT (city_id, slug) DO NOTHING;

-- Quartiers principaux d'Abidjan
INSERT INTO public.neighborhoods (commune_id, name, slug, center_point)
SELECT c.id, n.name, n.slug, ST_SetSRID(ST_MakePoint(n.lng, n.lat), 4326)::geography
FROM public.communes c
JOIN (VALUES
  ('cocody', 'Riviera Palmeraie', 'riviera-palmeraie', -3.9522, 5.3672),
  ('cocody', 'Angré 8e Tranche', 'angre-8e-tranche', -3.9885, 5.3881),
  ('cocody', 'Deux Plateaux Vallon', 'deux-plateaux-vallon', -3.9978, 5.3602),
  ('cocody', 'Ambassades', 'ambassades', -4.0012, 5.3422),
  ('marcory', 'Zone 4C', 'zone-4c', -3.9781, 5.2920),
  ('marcory', 'Biétry', 'bietry', -3.9675, 5.2845),
  ('yopougon', 'Niangon Sud', 'niangon-sud', -4.0932, 5.3281),
  ('yopougon', 'Selmer', 'selmer', -4.0691, 5.3412),
  ('plateau', 'Cité Administrative', 'cite-administrative', -4.0224, 5.3301),
  ('koumassi', 'Remblais', 'remblais', -3.9540, 5.2962),
  ('abobo', 'Abobo Baoulé', 'abobo-baoule', -4.0052, 5.4255)
) AS n(commune_slug, name, slug, lng, lat) ON c.slug = n.commune_slug
ON CONFLICT (commune_id, slug) DO NOTHING;

-- 2. Catalogue complet des 18 métiers initiaux (entièrement administrable par SuperAdmin)
INSERT INTO public.service_categories (name, slug, description, icon_name, display_order) VALUES
  ('Électricité', 'electricite', 'Dépannage tableau électrique, mise aux normes et installation complète', 'zap', 1),
  ('Plomberie', 'plomberie', 'Fuites, débouchage, sanitaires, chauffe-eau et tuyauterie', 'droplets', 2),
  ('Froid et climatisation', 'froid-climatisation', 'Entretien split, recharge gaz, réparation et installation climatiseurs', 'snowflake', 3),
  ('Mécanique automobile', 'mecanique-auto', 'Diagnostic moteur, vidange, freinage et dépannage sur place', 'car', 4),
  ('Mécanique moto', 'mecanique-moto', 'Révision, carburation, freins et dépannage deux-roues', 'bike', 5),
  ('Menuiserie', 'menuiserie', 'Portes, placards, meubles sur mesure bois et aluminium', 'hammer', 6),
  ('Serrurerie', 'serrurerie', 'Ouverture de porte, remplacement de serrure et blindage', 'key-round', 7),
  ('Maçonnerie', 'maconnerie', 'Rénovation, dalles, élévation de murs et étanchéité', 'brick-wall', 8),
  ('Peinture', 'peinture', 'Peinture intérieure, extérieure et revêtements décoratifs', 'paintbrush', 9),
  ('Carrelage', 'carrelage', 'Pose de carreaux sol et mur, faïence et finitions', 'grid-2x2', 10),
  ('Réparation électroménager', 'reparation-electromenager', 'Réfrigérateurs, machines à laver, cuisinières et micro-ondes', 'tv', 11),
  ('Informatique', 'informatique', 'Dépannage PC, réseaux Wi-Fi, maintenance bureautique', 'laptop', 12),
  ('Téléphonie', 'telephonie', 'Remplacement d''écran, batterie et déblocage smartphone', 'smartphone', 13),
  ('Installation de caméras', 'installation-cameras', 'Vidéosurveillance CCTV, NVR et accès mobile sécurisé', 'cctv', 14),
  ('Installation solaire', 'installation-solaire', 'Panneaux photovoltaïques, onduleurs et batteries domestiques', 'sun', 15),
  ('Nettoyage', 'nettoyage', 'Nettoyage résidentiel, fin de chantier et désinfection', 'sparkles', 16),
  ('Jardinage', 'jardinage', 'Entretien d''espaces verts, élagage et aménagement paysager', 'trees', 17),
  ('Déménagement', 'demenagement', 'Emballage, transport sécurisé et manutention Abidjan', 'truck', 18)
ON CONFLICT (slug) DO NOTHING;

-- 3. Formules Boost configurables (tarifs et durées en base uniquement)
INSERT INTO public.boost_plans (code, name, description, price_xof, duration_days, max_zones, visibility_rank, features) VALUES
  ('BOOST_LOCAL', 'Boost Local', 'Mise en avant prioritaire dans votre commune principale pendant 7 jours.', 5000, 7, 1, 1, '["Badge Sponsorisé conforme", "Priorité dans 1 commune", "Statistiques de clics"]'::jsonb),
  ('BOOST_PREMIUM', 'Boost Premium', 'Visibilité étendue sur 3 communes d''Abidjan pendant 14 jours.', 12000, 14, 3, 2, '["Badge Sponsorisé conforme", "Couverture jusqu''à 3 communes", "Mise en avant fiche service"]'::jsonb),
  ('BOOST_EXCELLENCE', 'Boost Excellence', 'Couverture complète de la ville pendant 30 jours pour artisans établis.', 25000, 30, 10, 3, '["Badge Sponsorisé conforme", "Toutes communes de la ville", "Priorité maximale recherche"]'::jsonb)
ON CONFLICT (code) DO NOTHING;

-- 4. Paramètres plateforme & documents légaux
INSERT INTO public.platform_settings (key, value, description) VALUES
  ('platform_identity', '{"name":"IvoirePro Services","country":"Côte d''Ivoire","currency":"XOF","phone_prefix":"+225","support_phone":"+225 07 00 00 00 00","timezone":"Africa/Abidjan"}'::jsonb, 'Identité et paramètres régionaux'),
  ('payment_policy', '{"mode":"CASH_ONLY","online_payments_enabled":false,"allow_partial_cash":true}'::jsonb, 'Règle non négociable : paiement en espèces uniquement'),
  ('tracking_policy', '{"gps_retention_days":30,"min_update_interval_sec":4,"max_speed_kmh":150}'::jsonb, 'Rétention et anti-usurpation GPS')
ON CONFLICT (key) DO NOTHING;
