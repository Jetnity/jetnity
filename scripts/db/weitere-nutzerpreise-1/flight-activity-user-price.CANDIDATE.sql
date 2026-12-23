-- REVIEW CANDIDATE ONLY. NOT INSTALLED.
-- Do not apply to Supabase Dev, Production, or any persistent database.
-- Isolated temporary PostgreSQL contract tests may apply this file.
--
-- Successor of public.trip_items_flug_handelsfelder_schuetzen() from
-- 20260829140000_trip_item_commercial_provenance.sql.
-- Predecessor INSERT: flight/stay/activity/note prices and provider fields
-- are nulled. Transfer/rental_car keep user-intake prices; provider fields
-- stay untrusted.
-- Predecessor UPDATE flight: old price, provider, external_ref, booking_url
-- always restored. Stay/activity/note restore the whole commercial set.
-- Transfer/rental_car restore only provider identity.
--
-- This candidate extends ONLY manual flight and activity user prices.
-- Allowed original state matches TypeScript:
--   flight: provider/external_ref/booking_url null and booking_status
--           is distinct from booked
--   activity: same identity, booking_status unconfirmed, booking_source
--             and booking_confirmed_at null
-- Provider-identified rows keep stored commercial fields.
-- Booked or commercially sourced rows keep stored prices.
-- Stay and note stay fail-closed. Transfer and rental_car keep the
-- installed user-intake price path.
-- Booking columns themselves are not rewritten here.
-- Other installed guards stay unchanged:
--   trip_items_aktualisiert_am, trip_items_graph_*,
--   trip_items_route_itinerary_schuetzen.
-- reise_anlegen() stays unchanged so #1348, #1360, #1361, #1362 and #1364
-- keep their own bodies.
-- Price origin/stand remain the #1364 candidate; this file does not add
-- columns or rewrite evidence.
-- No new table. No new column. No new function name.
-- This slice never activates the normal product path.
-- Rollback boundary: restore the predecessor trigger body from
-- 20260829140000_trip_item_commercial_provenance.sql.
-- BG1 / integrity catalog: this candidate is not installed, so the live catalog
-- is unchanged. A later installation must re-pin the trigger body.

create or replace function public.trip_items_flug_handelsfelder_schuetzen()
returns trigger
language plpgsql
volatile
security invoker
set search_path = public, pg_temp
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.kind in ('stay', 'note') then
      new.price_amount := null;
      new.price_currency := null;
      new.provider := null;
      new.external_ref := null;
      new.booking_url := null;
    elsif new.kind = 'flight' then
      new.provider := null;
      new.external_ref := null;
      new.booking_url := null;
      if new.booking_status is not distinct from 'booked' then
        new.price_amount := null;
        new.price_currency := null;
      end if;
    elsif new.kind = 'activity' then
      new.provider := null;
      new.external_ref := null;
      new.booking_url := null;
      if new.booking_status is distinct from 'unconfirmed'
        or new.booking_source is not null
        or new.booking_confirmed_at is not null then
        new.price_amount := null;
        new.price_currency := null;
      end if;
    elsif new.kind in ('transfer', 'rental_car') then
      new.provider := null;
      new.external_ref := null;
      new.booking_url := null;
    end if;
    return new;
  end if;

  if new.kind = 'flight' then
    if old.kind is distinct from 'flight' then
      new.price_amount := null;
      new.price_currency := null;
      new.provider := null;
      new.external_ref := null;
      new.booking_url := null;
    elsif old.provider is not null or old.external_ref is not null or old.booking_url is not null
      or old.booking_status is not distinct from 'booked' then
      new.price_amount := old.price_amount;
      new.price_currency := old.price_currency;
      new.provider := old.provider;
      new.external_ref := old.external_ref;
      new.booking_url := old.booking_url;
    else
      new.provider := old.provider;
      new.external_ref := old.external_ref;
      new.booking_url := old.booking_url;
    end if;
    return new;
  end if;

  if new.kind in ('stay', 'note') then
    if old.kind is distinct from new.kind then
      new.price_amount := null;
      new.price_currency := null;
      new.provider := null;
      new.external_ref := null;
      new.booking_url := null;
    else
      new.price_amount := old.price_amount;
      new.price_currency := old.price_currency;
      new.provider := old.provider;
      new.external_ref := old.external_ref;
      new.booking_url := old.booking_url;
    end if;
    return new;
  end if;

  if new.kind = 'activity' then
    if old.kind is distinct from 'activity' then
      new.price_amount := null;
      new.price_currency := null;
      new.provider := null;
      new.external_ref := null;
      new.booking_url := null;
    elsif old.provider is not null or old.external_ref is not null or old.booking_url is not null
      or old.booking_status is distinct from 'unconfirmed'
      or old.booking_source is not null
      or old.booking_confirmed_at is not null then
      new.price_amount := old.price_amount;
      new.price_currency := old.price_currency;
      new.provider := old.provider;
      new.external_ref := old.external_ref;
      new.booking_url := old.booking_url;
    else
      new.provider := old.provider;
      new.external_ref := old.external_ref;
      new.booking_url := old.booking_url;
    end if;
    return new;
  end if;

  if new.kind in ('transfer', 'rental_car') then
    if old.kind is distinct from new.kind then
      new.provider := null;
      new.external_ref := null;
      new.booking_url := null;
    else
      new.provider := old.provider;
      new.external_ref := old.external_ref;
      new.booking_url := old.booking_url;
    end if;
  end if;

  return new;
end
$$;
