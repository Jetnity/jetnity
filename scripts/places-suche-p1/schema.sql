-- Isolierter Schema-Nachbau von public.places für PLACES-P1.
-- Quelle: supabase/migrations/20260815060111_baseline.sql (pg_trgm),
--         supabase/migrations/20260820120000_places_referenz.sql,
--         supabase/migrations/20261101202029_places_search_quality_metadata.sql.
-- Nur lokale Diagnose-Datenbank. Keine Production-/Dev-Verbindung.

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

CREATE TABLE public.places (
  id text PRIMARY KEY
    CONSTRAINT places_id_laenge CHECK (char_length(btrim(id)) BETWEEN 1 AND 80),
  source text NOT NULL
    CONSTRAINT places_source_werte CHECK (source IN ('geonames', 'ourairports')),
  source_id text NOT NULL
    CONSTRAINT places_source_id_laenge CHECK (char_length(btrim(source_id)) BETWEEN 1 AND 40),
  name text NOT NULL
    CONSTRAINT places_name_laenge CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  typ text NOT NULL
    CONSTRAINT places_typ_werte CHECK (typ IN ('country', 'region', 'city', 'island', 'airport')),
  country text
    CONSTRAINT places_country_laenge CHECK (country IS NULL OR char_length(btrim(country)) BETWEEN 1 AND 80),
  country_code text
    CONSTRAINT places_country_code_form CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$'),
  region text
    CONSTRAINT places_region_laenge CHECK (region IS NULL OR char_length(btrim(region)) BETWEEN 1 AND 80),
  lat double precision
    CONSTRAINT places_lat_bereich CHECK (lat IS NULL OR (lat >= -90 AND lat <= 90)),
  lon double precision
    CONSTRAINT places_lon_bereich CHECK (lon IS NULL OR (lon >= -180 AND lon <= 180)),
  iata text
    CONSTRAINT places_iata_form CHECK (iata IS NULL OR iata ~ '^[A-Z]{3}$'),
  keywords text
    CONSTRAINT places_keywords_laenge CHECK (keywords IS NULL OR char_length(keywords) <= 800),
  updated_at timestamptz,
  CONSTRAINT places_quelle_eindeutig UNIQUE (source, source_id)
);

CREATE INDEX places_name_trgm ON public.places USING gin (name extensions.gin_trgm_ops);
CREATE INDEX places_keywords_trgm ON public.places USING gin (keywords extensions.gin_trgm_ops);
CREATE INDEX places_typ_idx ON public.places (typ);

ALTER TABLE public.places
  ADD COLUMN population bigint CONSTRAINT places_population_bereich CHECK (population IS NULL OR population >= 0),
  ADD COLUMN feature_code text CONSTRAINT places_feature_code_form CHECK (feature_code IS NULL OR feature_code ~ '^[A-Z0-9]{1,10}$');

CREATE INDEX places_country_typ_idx ON public.places (country_code, typ);
CREATE INDEX places_population_id_idx ON public.places (population DESC NULLS LAST, id);

ALTER TABLE public.places ENABLE ROW LEVEL SECURITY;
CREATE POLICY places_lesen ON public.places
  FOR SELECT TO PUBLIC USING (true);
