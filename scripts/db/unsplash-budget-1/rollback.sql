-- UNAPPLIED. Nimmt nur die Objekte aus install.sql zurück.
-- Bestehende Tabellen, Funktionen, Rollen und Policies bleiben unberührt.

DROP FUNCTION IF EXISTS public.unsplash_budget_reservieren();
DROP FUNCTION IF EXISTS public.unsplash_budget_sperren(integer);
DROP FUNCTION IF EXISTS unsplash_budget_private.ist_dienst();
DROP SCHEMA IF EXISTS unsplash_budget_private CASCADE;
