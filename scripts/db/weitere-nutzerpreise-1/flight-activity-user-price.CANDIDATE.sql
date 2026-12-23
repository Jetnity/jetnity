-- REVIEW CANDIDATE ONLY. NOT INSTALLED.
-- Do not apply to Supabase Dev, Production, or any persistent database.
-- Isolated temporary PostgreSQL contract tests may apply this file.
--
-- Successor of public.trip_items_flug_handelsfelder_schuetzen().
-- Allows authenticated/anon user prices on manual flight and activity rows.
-- Stay and note commercial fields stay fail-closed.
-- Transfer and rental_car keep the installed user-intake price path.
-- Provider, external_ref and booking_url stay untrusted on every client write.
-- Provider-identified flights keep their stored commercial fields.
-- No new table. No new column. No new function name.
-- reise_anlegen() stays unchanged so #1348, #1360, #1361, #1362 and #1364
-- keep their own bodies.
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
    elsif new.kind in ('flight', 'activity') then
      new.provider := null;
      new.external_ref := null;
      new.booking_url := null;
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
    elsif old.provider is not null or old.external_ref is not null or old.booking_url is not null then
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
    elsif old.provider is not null or old.external_ref is not null or old.booking_url is not null then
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
