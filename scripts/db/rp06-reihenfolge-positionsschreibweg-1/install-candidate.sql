-- RP-06, LOCAL / UNAPPLIED. Manuelle Installation nur nach separater Freigabe.
begin;
set local lock_timeout = '3s';

create function public.reise_tagespositionen_v1(_auftrag jsonb)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = pg_catalog, pg_temp
set row_security = on
as $rp06$
declare
  eigentuemer uuid := auth.uid();
  reise uuid;
  tag uuid;
  basis integer;
  seed uuid;
  rueck boolean;
  mutation text;
  vorher text;
  nachher text;
  delta jsonb;
  kanonisch jsonb;
  anzahl integer;
  eindeutig boolean;
  vorwaerts text;
  invers text;
  praefix text;
  revision_alt integer;
  letzte text;
  zeit timestamptz;
  wiederholung boolean;
  tag_datum date;
  etappe uuid;
  geschrieben integer;
begin
  if eigentuemer is null or current_user <> 'authenticated' then
    raise exception 'Sitzung fehlt' using errcode = '42501';
  end if;
  if jsonb_typeof(_auftrag) is distinct from 'object' or octet_length(_auftrag::text) > 131072 then
    raise exception 'Ungültiger Auftrag' using errcode = '22023';
  end if;

  reise := (_auftrag->>'trip_id')::uuid;
  tag := (_auftrag->>'day_id')::uuid;
  basis := (_auftrag->>'revision')::integer;
  seed := (_auftrag->>'seed')::uuid;
  rueck := (_auftrag->>'undo')::boolean;
  mutation := _auftrag->>'mutation_id';
  vorher := _auftrag->>'before_hash';
  nachher := _auftrag->>'after_hash';
  delta := _auftrag->'changes';

  -- Die Rekonstruktion verwirft fremde Schlüssel, Typwechsel und fehlende Felder.
  if reise is null or tag is null or seed is null or rueck is null
     or basis is null or basis not between 1 and 999999999
     or coalesce(mutation, '') !~ '^[0-9a-f]{64}$'
     or coalesce(vorher, '') !~ '^[0-9a-f]{64}$'
     or coalesce(nachher, '') !~ '^[0-9a-f]{64}$' or vorher = nachher
     or jsonb_typeof(delta) is distinct from 'array'
     or _auftrag is distinct from jsonb_build_object(
       'trip_id', reise, 'day_id', tag, 'revision', basis, 'seed', seed,
       'undo', rueck, 'mutation_id', mutation, 'before_hash', vorher,
       'after_hash', nachher, 'changes', delta) then
    raise exception 'Ungültige Felder' using errcode = '22023';
  end if;
  anzahl := jsonb_array_length(delta);
  if anzahl not between 2 and 500 then
    raise exception 'Ungültige Platzanzahl' using errcode = '22023';
  end if;

  select jsonb_agg(jsonb_build_object('id', id, 'von', von, 'nach', nach) order by id),
         count(distinct id) = anzahl and count(distinct von) = anzahl
           and array_agg(von order by von) = array_agg(nach order by nach)
           and bool_and(von between 1 and 500 and nach between 1 and 500 and von <> nach),
         string_agg(id::text || ':' || von || ':' || nach, ',' order by id),
         string_agg(id::text || ':' || nach || ':' || von, ',' order by id)
    into kanonisch, eindeutig, vorwaerts, invers
    from jsonb_to_recordset(delta) as w(id uuid, von integer, nach integer);
  if eindeutig is not true or kanonisch is distinct from delta then
    raise exception 'Keine eindeutige Permutation' using errcode = '22023';
  end if;

  -- Derselbe Schlüssel wie im Auftragsmodul. Keine Berechtigung aus Hashes.
  praefix := 'rp06-v1|' || reise || '|' || tag || '|';
  if mutation <> encode(sha256(convert_to(praefix || basis || '|' || seed || '|'
      || case when rueck then 'undo' else 'move' end || '|' || vorher || '|'
      || nachher || '|' || vorwaerts, 'UTF8')), 'hex') then
    raise exception 'Mutation passt nicht' using errcode = '22023';
  end if;

  -- Elternsperre serialisiert Aufträge. NOWAIT bei Kindern vermeidet eine
  -- Gegenläufigkeit mit direkten Kindänderungen und deren Revisionstrigger.
  select t.revision, t.last_mutation_id, t.updated_at into revision_alt, letzte, zeit
    from public.trips t where t.id = reise and t.user_id = eigentuemer for update;
  if not found then raise exception 'Reise nicht verfügbar' using errcode = '42501'; end if;
  wiederholung := letzte is not distinct from mutation and revision_alt = basis + 1;
  if not wiederholung and (revision_alt is distinct from basis or letzte = mutation) then
    raise exception 'Veraltete Fassung' using errcode = 'P0001';
  end if;
  if rueck and not wiederholung and (
      zeit is null or clock_timestamp() > zeit + interval '120 seconds'
      or clock_timestamp() < zeit - interval '5 seconds'
      or letzte is distinct from encode(sha256(convert_to(praefix || (basis - 1) || '|'
        || seed || '|move|' || nachher || '|' || vorher || '|' || invers, 'UTF8')), 'hex')) then
    raise exception 'Keine gültige Rücknahme' using errcode = 'P0001';
  end if;

  select d.day_date, d.stage_id into tag_datum, etappe from public.trip_days d
    where d.id = tag and d.trip_id = reise and d.user_id = eigentuemer for update nowait;
  if not found then raise exception 'Ungültiger Reisetag' using errcode = 'P0001'; end if;
  perform i.id from public.trip_items i
    where i.trip_id = reise and i.day_id = tag and i.user_id = eigentuemer
    order by i.id for update nowait;

  -- Nur freie, eindeutige Plätze innerhalb derselben Startzeit. Zusätzliche
  -- Spalten vorbereiteter Verträge, soweit vorhanden, ebenfalls schützen.
  with plaetze as (
    select i.*, count(*) over (partition by i.position) as belegung, to_jsonb(i) as roh
      from public.trip_items i
      where i.trip_id = reise and i.day_id = tag and i.user_id = eigentuemer
  )
  select count(*) into geschrieben
    from jsonb_to_recordset(delta) as w(id uuid, von integer, nach integer)
    join plaetze p on p.id = w.id
    join plaetze ziel on ziel.position = w.nach
    where p.position = case when wiederholung then w.nach else w.von end
      and p.belegung = 1 and ziel.belegung = 1
      and p.starts_at is not distinct from ziel.starts_at
      and p.kind in ('activity', 'note', 'transfer', 'stay', 'rental_car')
      and p.booking_status = 'unconfirmed' and p.booking_source is null and p.booking_confirmed_at is null
      and p.provider is null and p.external_ref is null and p.booking_url is null
      and p.price_amount is null and p.price_currency is null
      and p.mobility_mode is distinct from 'car' and p.time_zone is null
      and p.roh->>'user_stay_price' is null and p.roh->>'price_origin' is null and p.roh->>'price_as_of' is null
      and p.roh->>'departure_time_zone' is null and p.roh->>'arrival_time_zone' is null
      and not (p.metadata ? 'routeItinerary')
      and (p.stage_id is null or p.stage_id = etappe)
      and (p.starts_on is null or p.starts_on = tag_datum)
      and (p.ends_on is null or (p.starts_on is not null and p.ends_on = tag_datum))
      and (p.ends_at is null or (p.starts_at is not null and p.ends_at > p.starts_at));
  if geschrieben <> anzahl then raise exception 'Gesperrter oder fremder Platz' using errcode = 'P0001'; end if;
  if wiederholung then
    return jsonb_build_object('revision', revision_alt, 'mutation_id', mutation, 'replay', true);
  end if;

  update public.trip_items as i set position = w.nach
    from jsonb_to_recordset(delta) as w(id uuid, von integer, nach integer)
    where i.id = w.id and i.user_id = eigentuemer and i.trip_id = reise
      and i.day_id = tag and i.position = w.von;
  get diagnostics geschrieben = row_count;
  if geschrieben <> anzahl then raise exception 'Positionskonflikt' using errcode = 'P0001'; end if;

  -- Der bestehende AFTER STATEMENT-Trigger muss genau eine Revision erzeugen.
  -- Keine Unterdrückung oder Umkonfiguration der Trigger.
  update public.trips t set last_mutation_id = mutation
    where t.id = reise and t.user_id = eigentuemer and t.revision = basis + 1
      and t.last_mutation_id is not distinct from letzte;
  if not found then raise exception 'Revisionskonflikt' using errcode = 'P0001'; end if;
  return jsonb_build_object('revision', basis + 1, 'mutation_id', mutation, 'replay', false);
end
$rp06$;

revoke all on function public.reise_tagespositionen_v1(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.reise_tagespositionen_v1(jsonb) to authenticated;
comment on function public.reise_tagespositionen_v1(jsonb) is 'RP06-v1: geprüfte Tagespositionen, SECURITY INVOKER';
commit;
