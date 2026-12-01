-- Tests SQL de vérification des politiques RLS, contraintes d'unicité et requêtes PostGIS
BEGIN;

-- 1. Vérifier que RLS est activé sur toutes les tables publiques exposées
DO $$
DECLARE
  unprotected_count int;
BEGIN
  SELECT COUNT(*) INTO unprotected_count
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND c.relname NOT IN ('spatial_ref_sys')
    AND c.relrowsecurity = false;

  IF unprotected_count > 0 THEN
    RAISE EXCEPTION 'ÉCHEC RLS: % table(s) publique(s) sans Row Level Security activé', unprotected_count;
  END IF;
END $$;

-- 2. Vérifier la présence de l'index unique anti-double-affectation
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND indexname = 'uq_intervention_single_accepted'
  ) THEN
    RAISE EXCEPTION 'ÉCHEC CONTRAINTE: Index uq_intervention_single_accepted manquant';
  END IF;
END $$;

-- 3. Vérifier la contrainte paiement espèces uniquement
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.check_constraints
    WHERE constraint_schema = 'public'
      AND check_clause LIKE '%CASH_ONLY%'
  ) THEN
    RAISE EXCEPTION 'ÉCHEC PAIEMENT: Contrainte CASH_ONLY manquante';
  END IF;
END $$;

-- 4. Vérifier que la fonction PostGIS search_professionals_nearby s'exécute correctement
SELECT COUNT(*) FROM public.search_professionals_nearby(5.3544, -3.9810, 15, NULL, NULL, false, 0);

ROLLBACK;
