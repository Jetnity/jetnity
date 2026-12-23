-- REVIEW CANDIDATE ONLY. NOT INSTALLED.
-- Do not apply to Supabase Dev, Production, or any persistent database.
-- Isolated temporary PostgreSQL contract tests may apply this file.
--
-- Additive successor for optional endpoint time zones.
-- Existing single trip_items.time_zone stays unchanged and is never copied.
-- No historical rewrite, no RLS/role/auth change.
-- Older clients that do not know the new columns continue to read trips.
-- This slice never writes the new columns on the normal product path.
-- Rollback boundary: drop the new columns and restore the previous
-- trip_items_reihenfolge CHECK plus the previous reise_anlegen body from
-- 20260829140000. Rows already stored with endpoint zones would lose those
-- values and need a separate rollback decision.
-- The local order check stays the predecessor contract when endpoint zones
-- or clock times are incomplete. Complete transfer/flight endpoint data is
-- accepted only when both identifiers resolve uniquely and the arrival
-- instant is after the departure instant. Ambiguity is not limited to
-- 60-minute transitions. DST gaps and ambiguities stay undetermined.
-- BG1 / integrity catalog: this candidate is not installed, so the live catalog
-- is unchanged. A later installation must re-pin constraint and function bodies.

alter table public.trip_items
  add column if not exists departure_time_zone text,
  add column if not exists arrival_time_zone text;

alter table public.trip_items
  drop constraint if exists trip_items_departure_time_zone_format;
alter table public.trip_items
  add constraint trip_items_departure_time_zone_format check (
    departure_time_zone is null
    or (
      char_length(departure_time_zone) between 1 and 64
      and departure_time_zone = btrim(departure_time_zone)
      and departure_time_zone !~ '[[:cntrl:]]'
      and departure_time_zone !~ '\.\.'
      and departure_time_zone !~ '\\'
      and departure_time_zone !~ '://'
      and departure_time_zone !~ '^/'
      and departure_time_zone !~ '/$'
      and departure_time_zone !~ '^[Zz]$'
      and departure_time_zone !~ '^[+-][0-9]'
      and departure_time_zone ~ '^[A-Za-z][A-Za-z0-9_+/-]{0,63}$'
    )
  );

alter table public.trip_items
  drop constraint if exists trip_items_arrival_time_zone_format;
alter table public.trip_items
  add constraint trip_items_arrival_time_zone_format check (
    arrival_time_zone is null
    or (
      char_length(arrival_time_zone) between 1 and 64
      and arrival_time_zone = btrim(arrival_time_zone)
      and arrival_time_zone !~ '[[:cntrl:]]'
      and arrival_time_zone !~ '\.\.'
      and arrival_time_zone !~ '\\'
      and arrival_time_zone !~ '://'
      and arrival_time_zone !~ '^/'
      and arrival_time_zone !~ '/$'
      and arrival_time_zone !~ '^[Zz]$'
      and arrival_time_zone !~ '^[+-][0-9]'
      and arrival_time_zone ~ '^[A-Za-z][A-Za-z0-9_+/-]{0,63}$'
    )
  );

alter table public.trip_items
  drop constraint if exists trip_items_reihenfolge;
alter table public.trip_items
  add constraint trip_items_reihenfolge check (
    case
      when ends_on is null or starts_on is null then true
      when kind in ('transfer', 'flight')
        and starts_at is not null
        and ends_at is not null
        and departure_time_zone is not null
        and arrival_time_zone is not null
        then
          (((starts_on + starts_at) at time zone departure_time_zone) at time zone departure_time_zone) = (starts_on + starts_at)
          and (((ends_on + ends_at) at time zone arrival_time_zone) at time zone arrival_time_zone) = (ends_on + ends_at)
          and ((((starts_on + starts_at) at time zone departure_time_zone) - interval '30 minutes') at time zone departure_time_zone) is distinct from (starts_on + starts_at)
          and ((((starts_on + starts_at) at time zone departure_time_zone) + interval '30 minutes') at time zone departure_time_zone) is distinct from (starts_on + starts_at)
          and ((((starts_on + starts_at) at time zone departure_time_zone) - interval '60 minutes') at time zone departure_time_zone) is distinct from (starts_on + starts_at)
          and ((((starts_on + starts_at) at time zone departure_time_zone) + interval '60 minutes') at time zone departure_time_zone) is distinct from (starts_on + starts_at)
          and ((((starts_on + starts_at) at time zone departure_time_zone) - interval '120 minutes') at time zone departure_time_zone) is distinct from (starts_on + starts_at)
          and ((((starts_on + starts_at) at time zone departure_time_zone) + interval '120 minutes') at time zone departure_time_zone) is distinct from (starts_on + starts_at)
          and ((((starts_on + starts_at) at time zone departure_time_zone) - interval '180 minutes') at time zone departure_time_zone) is distinct from (starts_on + starts_at)
          and ((((starts_on + starts_at) at time zone departure_time_zone) + interval '180 minutes') at time zone departure_time_zone) is distinct from (starts_on + starts_at)
          and ((((ends_on + ends_at) at time zone arrival_time_zone) - interval '30 minutes') at time zone arrival_time_zone) is distinct from (ends_on + ends_at)
          and ((((ends_on + ends_at) at time zone arrival_time_zone) + interval '30 minutes') at time zone arrival_time_zone) is distinct from (ends_on + ends_at)
          and ((((ends_on + ends_at) at time zone arrival_time_zone) - interval '60 minutes') at time zone arrival_time_zone) is distinct from (ends_on + ends_at)
          and ((((ends_on + ends_at) at time zone arrival_time_zone) + interval '60 minutes') at time zone arrival_time_zone) is distinct from (ends_on + ends_at)
          and ((((ends_on + ends_at) at time zone arrival_time_zone) - interval '120 minutes') at time zone arrival_time_zone) is distinct from (ends_on + ends_at)
          and ((((ends_on + ends_at) at time zone arrival_time_zone) + interval '120 minutes') at time zone arrival_time_zone) is distinct from (ends_on + ends_at)
          and ((((ends_on + ends_at) at time zone arrival_time_zone) - interval '180 minutes') at time zone arrival_time_zone) is distinct from (ends_on + ends_at)
          and ((((ends_on + ends_at) at time zone arrival_time_zone) + interval '180 minutes') at time zone arrival_time_zone) is distinct from (ends_on + ends_at)
          and ((ends_on + ends_at) at time zone arrival_time_zone) > ((starts_on + starts_at) at time zone departure_time_zone)
      when ends_on > starts_on then true
      when ends_on = starts_on and (ends_at is null or starts_at is null or ends_at >= starts_at) then true
      else false
    end
  );

comment on column public.trip_items.departure_time_zone is
  'Optionale IANA-Zeitzone der Abfahrts- oder Abflugsortszeit. Unabhängig von time_zone. Null bleibt unbekannt.';
comment on column public.trip_items.arrival_time_zone is
  'Optionale IANA-Zeitzone der Ankunftsortszeit. Unabhängig von time_zone. Null bleibt unbekannt.';

create or replace function public.reise_anlegen(_reise jsonb)
returns uuid
language plpgsql
volatile
security invoker
set search_path = public, pg_temp
as $$
declare
  _uid uuid := (select auth.uid());
  _client_ref text;
  _trip_id uuid;
  _etappen jsonb;
  _tage jsonb;
  _ungeplante jsonb;
  _punkte integer;
  _assignment_mode text;
  _claimed_mode text;
  _stage_count integer;
  _has_valid_position boolean;
  _invalid_position boolean;
begin
  if _uid is null then
    raise exception 'Um eine Reise zu speichern, ist eine Anmeldung erforderlich.'
      using errcode = '42501';
  end if;

  if _reise is null or jsonb_typeof(_reise) <> 'object' then
    raise exception 'Die Reise muss ein JSON-Objekt sein.' using errcode = '22023';
  end if;

  if pg_column_size(_reise) > 262144 then
    raise exception 'Die Reise ist zu gross.' using errcode = '22023';
  end if;

  _client_ref := _reise ->> 'client_ref';
  if _client_ref is null or char_length(_client_ref) not between 1 and 64 then
    raise exception 'Die Reise trägt keine brauchbare Kennung.' using errcode = '22023';
  end if;

  _etappen := coalesce(_reise -> 'stages', '[]'::jsonb);
  _tage := coalesce(_reise -> 'days', '[]'::jsonb);
  _ungeplante := coalesce(_reise -> 'ungeplante', '[]'::jsonb);

  if jsonb_typeof(_etappen) <> 'array'
     or jsonb_typeof(_tage) <> 'array'
     or jsonb_typeof(_ungeplante) <> 'array' then
    raise exception 'stages, days und ungeplante müssen Listen sein.' using errcode = '22023';
  end if;

  if jsonb_array_length(_etappen) > 50 then
    raise exception 'Eine Reise trägt höchstens 50 Etappen.' using errcode = '22023';
  end if;

  if jsonb_array_length(_tage) > 366 then
    raise exception 'Eine Reise trägt höchstens 366 Tage.' using errcode = '22023';
  end if;

  select coalesce(sum(jsonb_array_length(coalesce(t.wert -> 'items', '[]'::jsonb))), 0)
         + jsonb_array_length(_ungeplante)
    into _punkte
    from jsonb_array_elements(_tage) as t(wert);

  if _punkte > 1000 then
    raise exception 'Eine Reise trägt höchstens 1000 Planpunkte.' using errcode = '22023';
  end if;

  _stage_count := jsonb_array_length(_etappen);
  _claimed_mode := nullif(btrim(coalesce(
    _reise ->> 'day_stage_assignment_mode',
    _reise ->> 'day_stage_assignment_source',
    ''
  )), '');
  if _claimed_mode is not null
     and _claimed_mode not in (
       'legacy_fallback', 'unassigned', 'single_destination', 'explicit', 'user'
     ) then
    raise exception 'Die Tageszuordnung ist ungültig.' using errcode = '22023';
  end if;

  select exists (
    select 1
      from jsonb_array_elements(_tage) as t(wert)
     where nullif(btrim(coalesce(t.wert ->> 'stage_position', '')), '') is not null
       and (
         btrim(t.wert ->> 'stage_position') !~ '^[0-9]+$'
         or (btrim(t.wert ->> 'stage_position'))::smallint < 1
         or (btrim(t.wert ->> 'stage_position'))::smallint > greatest(_stage_count, 0)
         or not exists (
           select 1
             from jsonb_array_elements(_etappen) with ordinality as e(wert, nr)
            where coalesce((e.wert ->> 'position')::smallint, e.nr::smallint)
                  = (btrim(t.wert ->> 'stage_position'))::smallint
         )
       )
  ) into _invalid_position;
  if _invalid_position then
    raise exception 'Die Tageszuordnung ist ungültig.' using errcode = '22023';
  end if;

  select exists (
    select 1
      from jsonb_array_elements(_tage) as t(wert)
     where nullif(btrim(coalesce(t.wert ->> 'stage_position', '')), '') is not null
  ) into _has_valid_position;

  -- Kanonische Ableitung, identisch zu dayStageAssignmentModeAbleiten().
  -- Neue Requests minten niemals legacy_fallback.
  -- single_destination gilt nur bei genau einer Stage. 0 Stages sind fail-closed.
  if _stage_count < 1 then
    raise exception 'Die Tageszuordnung ist ungültig.' using errcode = '22023';
  elsif _stage_count = 1 then
    _assignment_mode := 'single_destination';
  elsif _has_valid_position then
    _assignment_mode := 'explicit';
  else
    _assignment_mode := 'unassigned';
  end if;

  insert into public.trips (
    user_id, client_ref, title, origin, origin_place_id, start_date, end_date, travellers,
    currency, budget_amount, status, pace, interests, travel_wish, day_stage_assignment_mode
  )
  values (
    _uid,
    _client_ref,
    btrim(coalesce(_reise ->> 'title', '')),
    nullif(btrim(coalesce(_reise ->> 'origin', '')), ''),
    nullif(btrim(coalesce(_reise ->> 'origin_place_id', '')), ''),
    (_reise ->> 'start_date')::date,
    (_reise ->> 'end_date')::date,
    coalesce((_reise ->> 'travellers')::smallint, 1),
    coalesce(nullif(_reise ->> 'currency', ''), 'CHF'),
    (_reise ->> 'budget_amount')::numeric,
    'draft',
    coalesce(nullif(_reise ->> 'pace', ''), 'balanced'),
    coalesce(
      (select array_agg(distinct w)
         from jsonb_array_elements_text(coalesce(_reise -> 'interests', '[]'::jsonb)) as w),
      '{}'::text[]
    ),
    nullif(btrim(coalesce(_reise ->> 'travel_wish', '')), ''),
    _assignment_mode
  )
  on conflict (user_id, client_ref) do nothing
  returning id into _trip_id;

  if _trip_id is null then
    select id into _trip_id
      from public.trips
      where user_id = _uid and client_ref = _client_ref;
    return _trip_id;
  end if;

  perform set_config('jetnity.graph_mutation', '1', true);

  insert into public.trip_stages (
    trip_id, user_id, position, name, country_code, arrival_date, departure_date,
    latitude, longitude, place_id
  )
  select
    _trip_id,
    _uid,
    coalesce((e.wert ->> 'position')::smallint, e.nr::smallint),
    btrim(coalesce(e.wert ->> 'name', '')),
    nullif(upper(btrim(coalesce(e.wert ->> 'country_code', ''))), ''),
    (e.wert ->> 'arrival_date')::date,
    (e.wert ->> 'departure_date')::date,
    (nullif(e.wert ->> 'latitude', ''))::double precision,
    (nullif(e.wert ->> 'longitude', ''))::double precision,
    nullif(btrim(coalesce(e.wert ->> 'place_id', '')), '')
  from jsonb_array_elements(_etappen) with ordinality as e(wert, nr);

  insert into public.trip_days (trip_id, user_id, day_index, day_date, title, stage_id)
  select
    _trip_id,
    _uid,
    coalesce((t.wert ->> 'day_index')::smallint, t.nr::smallint),
    (t.wert ->> 'day_date')::date,
    nullif(btrim(coalesce(t.wert ->> 'title', '')), ''),
    case
      when _assignment_mode = 'unassigned' then null
      else s.id
    end
  from jsonb_array_elements(_tage) with ordinality as t(wert, nr)
  left join lateral (
    select st.id
      from public.trip_stages st
     where st.trip_id = _trip_id
       and _assignment_mode <> 'unassigned'
       and st.position = coalesce(
             (t.wert ->> 'stage_position')::smallint,
             case
               when _assignment_mode = 'single_destination'
                 then 1
               else null
             end
           )
     order by st.created_at, st.id
     limit 1
  ) as s on true;

  insert into public.trip_items (
    trip_id, user_id, day_id, stage_id, kind, title, note, position,
    starts_on, starts_at, ends_on, ends_at,
    departure_time_zone, arrival_time_zone,
    price_amount, price_currency, provider, external_ref, booking_url,
    booking_status, booking_source, booking_confirmed_at,
    mobility_mode, origin_place_id, destination_place_id, origin_name, destination_name,
    connection_ref, mobility_changes, mobility_evidence,
    rental_supplier, vehicle_class, transmission, rental_evidence,
    metadata
  )
  select
    _trip_id,
    _uid,
    d.id,
    d.stage_id,
    coalesce(nullif(p.wert ->> 'kind', ''), 'note'),
    btrim(coalesce(p.wert ->> 'title', '')),
    nullif(btrim(coalesce(p.wert ->> 'note', '')), ''),
    coalesce((p.wert ->> 'position')::smallint, p.pos::smallint),
    (nullif(p.wert ->> 'starts_on', ''))::date,
    (nullif(p.wert ->> 'starts_at', ''))::time,
    (nullif(p.wert ->> 'ends_on', ''))::date,
    (nullif(p.wert ->> 'ends_at', ''))::time,
    nullif(p.wert ->> 'departure_time_zone', ''),
    nullif(p.wert ->> 'arrival_time_zone', ''),
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then (nullif(p.wert ->> 'price_amount', ''))::numeric
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then nullif(upper(btrim(coalesce(p.wert ->> 'price_currency', ''))), '')
      else null
    end,
    null,
    null,
    null,
    case
      when btrim(coalesce(p.wert ->> 'booking_status', '')) = 'booked'
           and coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('flight', 'stay', 'transfer', 'rental_car')
        then 'booked'
      else 'unconfirmed'
    end,
    case
      when btrim(coalesce(p.wert ->> 'booking_status', '')) = 'booked'
           and coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('flight', 'stay', 'transfer', 'rental_car')
        then 'user'
      else null
    end,
    case
      when btrim(coalesce(p.wert ->> 'booking_status', '')) = 'booked'
           and coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('flight', 'stay', 'transfer', 'rental_car')
        then coalesce(
          nullif(p.wert ->> 'booking_confirmed_at', '')::timestamptz,
          now()
        )
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'transfer'
           and nullif(btrim(coalesce(p.wert ->> 'mobility_mode', '')), '')
               in ('rail', 'bus', 'ferry', 'transfer', 'car')
        then btrim(p.wert ->> 'mobility_mode')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then nullif(btrim(coalesce(p.wert ->> 'origin_place_id', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then nullif(btrim(coalesce(p.wert ->> 'destination_place_id', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then nullif(btrim(coalesce(p.wert ->> 'origin_name', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then nullif(btrim(coalesce(p.wert ->> 'destination_name', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'transfer'
        then nullif(btrim(coalesce(p.wert ->> 'connection_ref', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'transfer'
        then nullif(p.wert ->> 'mobility_changes', '')::smallint
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'transfer'
           and (
             nullif(btrim(coalesce(p.wert ->> 'mobility_mode', '')), '')
               in ('rail', 'bus', 'ferry', 'transfer', 'car')
             or nullif(btrim(coalesce(p.wert ->> 'origin_name', '')), '') is not null
             or nullif(btrim(coalesce(p.wert ->> 'destination_name', '')), '') is not null
           )
        then 'user'
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'rental_car'
        then nullif(btrim(coalesce(p.wert ->> 'rental_supplier', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'rental_car'
           and nullif(btrim(coalesce(p.wert ->> 'vehicle_class', '')), '')
               in ('economy', 'compact', 'intermediate', 'fullsize', 'suv', 'van', 'luxury')
        then btrim(p.wert ->> 'vehicle_class')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'rental_car'
           and nullif(btrim(coalesce(p.wert ->> 'transmission', '')), '')
               in ('automatic', 'manual')
        then btrim(p.wert ->> 'transmission')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'rental_car'
           and (
             nullif(btrim(coalesce(p.wert ->> 'rental_supplier', '')), '') is not null
             or nullif(btrim(coalesce(p.wert ->> 'vehicle_class', '')), '') is not null
             or nullif(btrim(coalesce(p.wert ->> 'origin_name', '')), '') is not null
             or nullif(btrim(coalesce(p.wert ->> 'destination_name', '')), '') is not null
           )
        then 'user'
      else null
    end,
    public.flug_route_itinerary_metadata(
      coalesce(nullif(p.wert ->> 'kind', ''), 'note'),
      p.wert -> 'route_itinerary'
    )
  from jsonb_array_elements(_tage) with ordinality as t(wert, nr)
  cross join lateral jsonb_array_elements(coalesce(t.wert -> 'items', '[]'::jsonb))
    with ordinality as p(wert, pos)
  join public.trip_days d
    on d.trip_id = _trip_id
   and d.day_index = coalesce((t.wert ->> 'day_index')::smallint, t.nr::smallint);

  insert into public.trip_items (
    trip_id, user_id, day_id, stage_id, kind, title, note, position,
    starts_on, starts_at, ends_on, ends_at,
    departure_time_zone, arrival_time_zone,
    price_amount, price_currency, provider, external_ref, booking_url,
    booking_status, booking_source, booking_confirmed_at,
    mobility_mode, origin_place_id, destination_place_id, origin_name, destination_name,
    connection_ref, mobility_changes, mobility_evidence,
    rental_supplier, vehicle_class, transmission, rental_evidence,
    metadata
  )
  select
    _trip_id,
    _uid,
    null,
    null,
    coalesce(nullif(p.wert ->> 'kind', ''), 'note'),
    btrim(coalesce(p.wert ->> 'title', '')),
    nullif(btrim(coalesce(p.wert ->> 'note', '')), ''),
    coalesce((p.wert ->> 'position')::smallint, p.pos::smallint),
    (nullif(p.wert ->> 'starts_on', ''))::date,
    (nullif(p.wert ->> 'starts_at', ''))::time,
    (nullif(p.wert ->> 'ends_on', ''))::date,
    (nullif(p.wert ->> 'ends_at', ''))::time,
    nullif(p.wert ->> 'departure_time_zone', ''),
    nullif(p.wert ->> 'arrival_time_zone', ''),
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then (nullif(p.wert ->> 'price_amount', ''))::numeric
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then nullif(upper(btrim(coalesce(p.wert ->> 'price_currency', ''))), '')
      else null
    end,
    null,
    null,
    null,
    case
      when btrim(coalesce(p.wert ->> 'booking_status', '')) = 'booked'
           and coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('flight', 'stay', 'transfer', 'rental_car')
        then 'booked'
      else 'unconfirmed'
    end,
    case
      when btrim(coalesce(p.wert ->> 'booking_status', '')) = 'booked'
           and coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('flight', 'stay', 'transfer', 'rental_car')
        then 'user'
      else null
    end,
    case
      when btrim(coalesce(p.wert ->> 'booking_status', '')) = 'booked'
           and coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('flight', 'stay', 'transfer', 'rental_car')
        then coalesce(
          nullif(p.wert ->> 'booking_confirmed_at', '')::timestamptz,
          now()
        )
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'transfer'
           and nullif(btrim(coalesce(p.wert ->> 'mobility_mode', '')), '')
               in ('rail', 'bus', 'ferry', 'transfer', 'car')
        then btrim(p.wert ->> 'mobility_mode')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then nullif(btrim(coalesce(p.wert ->> 'origin_place_id', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then nullif(btrim(coalesce(p.wert ->> 'destination_place_id', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then nullif(btrim(coalesce(p.wert ->> 'origin_name', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') in ('transfer', 'rental_car')
        then nullif(btrim(coalesce(p.wert ->> 'destination_name', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'transfer'
        then nullif(btrim(coalesce(p.wert ->> 'connection_ref', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'transfer'
        then nullif(p.wert ->> 'mobility_changes', '')::smallint
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'transfer'
           and (
             nullif(btrim(coalesce(p.wert ->> 'mobility_mode', '')), '')
               in ('rail', 'bus', 'ferry', 'transfer', 'car')
             or nullif(btrim(coalesce(p.wert ->> 'origin_name', '')), '') is not null
             or nullif(btrim(coalesce(p.wert ->> 'destination_name', '')), '') is not null
           )
        then 'user'
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'rental_car'
        then nullif(btrim(coalesce(p.wert ->> 'rental_supplier', '')), '')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'rental_car'
           and nullif(btrim(coalesce(p.wert ->> 'vehicle_class', '')), '')
               in ('economy', 'compact', 'intermediate', 'fullsize', 'suv', 'van', 'luxury')
        then btrim(p.wert ->> 'vehicle_class')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'rental_car'
           and nullif(btrim(coalesce(p.wert ->> 'transmission', '')), '')
               in ('automatic', 'manual')
        then btrim(p.wert ->> 'transmission')
      else null
    end,
    case
      when coalesce(nullif(p.wert ->> 'kind', ''), 'note') = 'rental_car'
           and (
             nullif(btrim(coalesce(p.wert ->> 'rental_supplier', '')), '') is not null
             or nullif(btrim(coalesce(p.wert ->> 'vehicle_class', '')), '') is not null
             or nullif(btrim(coalesce(p.wert ->> 'origin_name', '')), '') is not null
             or nullif(btrim(coalesce(p.wert ->> 'destination_name', '')), '') is not null
           )
        then 'user'
      else null
    end,
    public.flug_route_itinerary_metadata(
      coalesce(nullif(p.wert ->> 'kind', ''), 'note'),
      p.wert -> 'route_itinerary'
    )
  from jsonb_array_elements(_ungeplante) with ordinality as p(wert, pos);

  return _trip_id;
end
$$;

comment on function public.reise_anlegen(jsonb) is
  'Legt eine Reise samt Etappen, Tagen und Planpunkten für das aufrufende Konto an. Idempotent über trips.client_ref. SECURITY INVOKER. Optionale Endpunktzeitzonen werden nur übernommen, wenn die Nutzlast sie ausdrücklich enthält.';

revoke all on function public.reise_anlegen(jsonb) from public, anon;
grant execute on function public.reise_anlegen(jsonb) to authenticated;
