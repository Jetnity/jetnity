-- Nimmt nur die Objekte aus install.sql zurück. Kein CASCADE: Hängt etwas anderes
-- daran, bricht der Rückbau ab und löscht nichts.
--
-- Löscht keine kanonischen Abo-Daten in abo_private und keine Zahlungsdaten.
-- Sind Ereignis- oder Zuordnungszeilen eingetragen, bricht der Rückbau ab.
-- Produktive Lösch- und Aufbewahrungsfristen sind hier nicht festgelegt.

BEGIN;

DO $$
BEGIN
  IF to_regnamespace('stripe_ereignis_private') IS NULL THEN
    IF to_regprocedure('public.stripe_identitaet_binden(uuid,text,text)') IS NOT NULL
       OR to_regprocedure('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text,text,text,timestamptz,timestamptz,timestamptz)') IS NOT NULL
       OR to_regprocedure('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)') IS NOT NULL THEN
      RAISE EXCEPTION 'Unerwartete Stripe-Funktion ohne Schema';
    END IF;
    RETURN;
  END IF;
END;
$$;

SELECT coalesce(to_regnamespace('stripe_ereignis_private') IS NOT NULL, false) AS stripe_s2_katalog
\gset
\if :stripe_s2_katalog
\ir katalog.sql
\endif

DO $$
BEGIN
  IF to_regnamespace('stripe_ereignis_private') IS NULL THEN
    RETURN;
  END IF;
  IF to_regclass('stripe_ereignis_private.ereignisse') IS NOT NULL THEN
    LOCK TABLE stripe_ereignis_private.kunden, stripe_ereignis_private.abos, stripe_ereignis_private.ereignisse
      IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM stripe_ereignis_private.ereignisse)
       OR EXISTS (SELECT 1 FROM stripe_ereignis_private.kunden)
       OR EXISTS (SELECT 1 FROM stripe_ereignis_private.abos) THEN
      RAISE EXCEPTION 'Ereignis- oder Zuordnungsdaten sind eingetragen: Löschen braucht einen Produktentscheid';
    END IF;
  END IF;
END;
$$;

DO $$
DECLARE
  fremd text;
BEGIN
  IF to_regnamespace('stripe_ereignis_private') IS NULL THEN
    RETURN;
  END IF;

  SELECT pg_catalog.string_agg(DISTINCT abhängig, ', ')
  INTO fremd
  FROM (
    SELECT n.nspname || '.' || c.relname AS abhängig
    FROM pg_catalog.pg_depend d
    JOIN pg_catalog.pg_class c ON c.oid = d.objid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE d.refobjid IN (
      SELECT oid FROM pg_catalog.pg_class
      WHERE relnamespace = 'stripe_ereignis_private'::regnamespace
    )
      AND n.nspname IS DISTINCT FROM 'stripe_ereignis_private'
      AND c.relkind IN ('r', 'v', 'm')
    UNION ALL
    SELECT p.pronamespace::regnamespace::text || '.' || p.proname
    FROM pg_catalog.pg_depend d
    JOIN pg_catalog.pg_proc p ON p.oid = d.objid
    WHERE d.refobjid IN (
      SELECT oid FROM pg_catalog.pg_proc
      WHERE pronamespace IN (
        'stripe_ereignis_private'::regnamespace,
        'public'::regnamespace
      )
        AND proname IN (
          'stripe_identitaet_binden',
          'stripe_ereignis_verarbeiten',
          'konto_aktiv',
          'abo_aktuell_gueltig',
          'fingerabdruck_bilden',
          'ereignis_identitaet_bilden'
        )
    )
      AND p.proname NOT IN (
        'stripe_identitaet_binden',
        'stripe_ereignis_verarbeiten',
        'konto_aktiv',
        'abo_aktuell_gueltig',
        'fingerabdruck_bilden',
        'ereignis_identitaet_bilden'
      )
  ) gefunden;

  IF fremd IS NOT NULL THEN
    RAISE EXCEPTION 'Unerwartete Abhängigkeit: %', fremd;
  END IF;
END;
$$;

DROP FUNCTION IF EXISTS public.stripe_ereignis_verarbeiten(text, text, text, text, text, text, text, text, text, timestamptz, text, text, timestamptz, text, timestamptz, text, boolean, text, text, text, text, timestamptz, text, text, text, timestamptz, timestamptz, timestamptz);
DROP FUNCTION IF EXISTS public.stripe_ereignis_verarbeiten(text, text, text, text, text, text, timestamptz, timestamptz, timestamptz);
DROP FUNCTION IF EXISTS public.stripe_identitaet_binden(uuid, text, text);
DROP FUNCTION IF EXISTS stripe_ereignis_private.ereignis_identitaet_bilden(text, text, text, text, text, text, text, text, timestamptz, text, text, timestamptz, text, timestamptz, text, boolean, text, text, text, text, timestamptz, text);
DROP FUNCTION IF EXISTS stripe_ereignis_private.fingerabdruck_bilden(text, text, text, text, text, timestamptz, timestamptz, timestamptz);
DROP FUNCTION IF EXISTS stripe_ereignis_private.abo_aktuell_gueltig(uuid, text);
DROP FUNCTION IF EXISTS stripe_ereignis_private.konto_aktiv(uuid);
DROP TABLE IF EXISTS stripe_ereignis_private.ereignisse;
DROP TABLE IF EXISTS stripe_ereignis_private.abos;
DROP TABLE IF EXISTS stripe_ereignis_private.kunden;
DROP SCHEMA IF EXISTS stripe_ereignis_private;

COMMIT;
