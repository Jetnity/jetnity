-- REVIEW CANDIDATE ONLY. NOT INSTALLED.
-- Do not apply to Supabase Dev, Production, or any persistent database.
-- Isolated temporary PostgreSQL contract tests may apply this file.
--
-- Additive successor for optional user price origin and price stand.
-- Reuses S5-A user source kinds user_intake and manual.
-- Provider origin is never stored on trip_items. A provider name is not evidence.
-- retrieved_at stays on trip_item_commercial_provenance and is not copied here.
-- No historical rewrite. No RLS/role/auth change. No new table.
-- Older clients that do not know the new columns continue to read trips.
-- This slice never writes the new columns on the normal product path.
-- Rollback boundary: drop the new columns and constraints.
-- Rows already stored with origin or stand would lose those values and need
-- a separate rollback decision.
-- Compatibility: this candidate does not replace reise_anlegen().
-- Prepared contracts #1348, #1360, #1361 and #1362 keep their own bodies.
-- BG1 / integrity catalog: this candidate is not installed, so the live catalog
-- is unchanged. A later installation must re-pin constraint bodies.

alter table public.trip_items
  add column if not exists price_origin text,
  add column if not exists price_as_of text;

alter table public.trip_items
  drop constraint if exists trip_items_price_origin_werte;
alter table public.trip_items
  add constraint trip_items_price_origin_werte check (
    price_origin is null
    or price_origin in ('user_intake', 'manual')
  );

alter table public.trip_items
  drop constraint if exists trip_items_price_as_of_format;
alter table public.trip_items
  add constraint trip_items_price_as_of_format check (
    price_as_of is null
    or price_as_of ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    or price_as_of ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]{1,3})?)?(Z|[+-][0-9]{2}:[0-9]{2})$'
  );

alter table public.trip_items
  drop constraint if exists trip_items_price_nachweis_braucht_betrag;
alter table public.trip_items
  add constraint trip_items_price_nachweis_braucht_betrag check (
    (price_origin is null and price_as_of is null)
    or (price_amount is not null and price_currency is not null)
  );

comment on column public.trip_items.price_origin is
  'Optional user price origin. Only user_intake or manual. Never a provider source.';
comment on column public.trip_items.price_as_of is
  'Optional user price stand at evidenced precision. Date stays a date. Not a provider retrieval time.';
