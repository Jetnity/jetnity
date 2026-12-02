import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Leitet die drei ersetzten Guard-Funktionen aus dem unveränderten V8-Körper ab.
// Die Stage-3-Datei bleibt bytegleich. Die Pins sind SHA-256 von prosrc.

const hier = dirname(fileURLToPath(import.meta.url))
const wurzel = join(hier, '../../..')
const isoliert = readFileSync(join(wurzel, 'scripts/db/official-truth-at-stage3/native-isolated-guard.sql'), 'utf8')
const katalogPin = 'aaf93dcd12350720cac4ce76e557043908760034d353851e9de6c6094bea3086'

function ausschnitt(sql, signatur) {
  const kopf = `CREATE OR REPLACE FUNCTION ${signatur}`
  const start = sql.indexOf(kopf)
  if (start < 0) throw new Error(`Funktion fehlt: ${signatur}`)
  const oeffnen = sql.indexOf('AS $function$', start)
  const koerperStart = oeffnen + 'AS $function$'.length
  const koerperEnde = sql.indexOf('$function$', koerperStart)
  const ende = sql.indexOf(';', koerperEnde)
  if (oeffnen < 0 || koerperEnde < 0 || ende < 0) throw new Error(`Körper fehlt: ${signatur}`)
  return { anweisung: sql.slice(start, ende + 1), koerper: sql.slice(koerperStart, koerperEnde) }
}

function pin(koerper) {
  return createHash('sha256').update(koerper).digest('hex')
}

function einmal(text, von, nach, name) {
  const erstes = text.indexOf(von)
  if (erstes < 0 || text.indexOf(von, erstes + von.length) >= 0) throw new Error(`Genau eine Stelle: ${name}`)
  return text.slice(0, erstes) + nach + text.slice(erstes + von.length)
}

const assertSignatur = 'official_v3_guard_private.assert_catalog_v1()'
const requireSignatur = 'official_v3_guard_private.require_open_v1()'
const alarmSignatur = 'public.official_v3_guard_alarm_status_v1()'
const assertTeil = ausschnitt(isoliert, assertSignatur)
const requireTeil = ausschnitt(isoliert, requireSignatur)
const alarmTeil = ausschnitt(isoliert, alarmSignatur)

const v8Wahl = `  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v WHERE v.singleton;`
const v9Wahl = `  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_unsplash_budget_v9 v WHERE v.singleton;`

const assertNeu = einmal(
  einmal(
    einmal(
      assertTeil.anweisung,
      '  stage3_v8 official_v3_guard_private.bg1_prod_ch_at_stage3_v8%ROWTYPE;',
      `  stage3_v8 official_v3_guard_private.bg1_prod_ch_at_stage3_v8%ROWTYPE;
  unsplash official_v3_guard_private.bg1_prod_unsplash_budget_v9%ROWTYPE;`,
      'assert-variable',
    ),
    '  SELECT * INTO STRICT stage3_v8 FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton;',
    `  SELECT * INTO STRICT stage3_v8 FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton;
  SELECT * INTO STRICT unsplash FROM official_v3_guard_private.bg1_prod_unsplash_budget_v9 WHERE singleton;`,
    'assert-select',
  ),
  // Die Generation gegen state_v1 gehört nur in die Installation (guard-ende.sql).
  // Im dauerhaften Assert würde ein erreichter Vollnachweis die Katalogprüfung sprengen.
  ' OR stage3_v8.catalog IS DISTINCT FROM official_v3_guard_private.catalog_status_v1() THEN',
  ` OR stage3_v8.catalog IS DISTINCT FROM unsplash.vorgaenger_katalog
 OR unsplash.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(stage3_v8.catalog::text,'UTF8')),'hex')
 OR unsplash.predecessor_baseline_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(stage3_v8)||jsonb_build_object('proof_not_before',extract(epoch FROM stage3_v8.proof_not_before)))::text,'UTF8')),'hex')
 OR unsplash.required_generation<=stage3_v8.required_generation
 OR unsplash.proof_not_before<=stage3_v8.proof_not_before
 OR unsplash.source_digest IS DISTINCT FROM stage3_v8.source_digest
 OR unsplash.catalog IS DISTINCT FROM official_v3_guard_private.catalog_status_v1()
 OR unsplash.nachfolger_assert_pin IS DISTINCT FROM (SELECT encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') FROM pg_proc p WHERE p.oid=to_regprocedure('official_v3_guard_private.assert_catalog_v1()'))
 OR unsplash.nachfolger_require_pin IS DISTINCT FROM (SELECT encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') FROM pg_proc p WHERE p.oid=to_regprocedure('official_v3_guard_private.require_open_v1()'))
 OR unsplash.nachfolger_alarm_pin IS DISTINCT FROM (SELECT encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') FROM pg_proc p WHERE p.oid=to_regprocedure('public.official_v3_guard_alarm_status_v1()'))
 OR NOT official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(unsplash.vorgaenger_katalog, official_v3_guard_private.catalog_status_v1()) THEN`,
  'assert-katalog',
)

const requireNeu = einmal(requireTeil.anweisung, v8Wahl, `${v8Wahl}\n${v9Wahl}`, 'require')
const alarmNeu = einmal(alarmTeil.anweisung, v8Wahl, `${v8Wahl}\n${v9Wahl}`, 'alarm')

const anfang = `-- UNAPPLIED. Anfang der Production-Transaktion, vor jedem Unsplash-Objekt.
-- Bricht ab, wenn der Production-Guard V8 oder eine erforderliche Funktion fehlt
-- oder ihr Körper nicht mehr der V8-Pin ist. Kein COMMIT.

DO $unsplash_guard_anfang$
DECLARE
  katalog_pin text;
  assert_pin text;
  require_pin text;
  alarm_pin text;
  v8_katalog jsonb;
  lebendig jsonb;
BEGIN
  IF current_setting('jetnity.unsplash_production_install', true) IS DISTINCT FROM 'kandidat' THEN
    RAISE EXCEPTION 'UNSPLASH_PRODUCTION_INSTALL_FORBIDDEN' USING ERRCODE = 'P7996';
  END IF;
  IF to_regprocedure('official_v3_guard_private.catalog_status_v1()') IS NULL
    OR to_regprocedure('official_v3_guard_private.assert_catalog_v1()') IS NULL
    OR to_regprocedure('official_v3_guard_private.require_open_v1()') IS NULL
    OR to_regprocedure('public.official_v3_guard_alarm_status_v1()') IS NULL
    OR to_regprocedure('official_v3_guard_private.immutable_v1()') IS NULL
    OR to_regclass('official_v3_guard_private.bg1_prod_ch_at_stage3_v8') IS NULL
    OR to_regclass('official_v3_guard_private.state_v1') IS NULL
  THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_GUARD_FEHLT' USING ERRCODE = 'P7996';
  END IF;
  SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') INTO katalog_pin
    FROM pg_proc p WHERE p.oid = to_regprocedure('official_v3_guard_private.catalog_status_v1()');
  SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') INTO assert_pin
    FROM pg_proc p WHERE p.oid = to_regprocedure('official_v3_guard_private.assert_catalog_v1()');
  SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') INTO require_pin
    FROM pg_proc p WHERE p.oid = to_regprocedure('official_v3_guard_private.require_open_v1()');
  SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') INTO alarm_pin
    FROM pg_proc p WHERE p.oid = to_regprocedure('public.official_v3_guard_alarm_status_v1()');
  IF katalog_pin IS DISTINCT FROM '${katalogPin}'
    OR assert_pin IS DISTINCT FROM '${pin(assertTeil.koerper)}'
    OR require_pin IS DISTINCT FROM '${pin(requireTeil.koerper)}'
    OR alarm_pin IS DISTINCT FROM '${pin(alarmTeil.koerper)}'
  THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_GUARD_ABWEICHUNG' USING ERRCODE = 'P7996';
  END IF;
  SELECT catalog INTO STRICT v8_katalog
    FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton;
  lebendig := official_v3_guard_private.catalog_status_v1();
  IF lebendig IS DISTINCT FROM v8_katalog THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_GUARD_ABWEICHUNG' USING ERRCODE = 'P7996';
  END IF;
  CREATE TEMP TABLE unsplash_bg1_sicherung (
    katalog jsonb NOT NULL,
    assert_definition text NOT NULL,
    require_definition text NOT NULL,
    alarm_definition text NOT NULL
  ) ON COMMIT DROP;
  INSERT INTO unsplash_bg1_sicherung
  SELECT lebendig,
    pg_get_functiondef('official_v3_guard_private.assert_catalog_v1()'::regprocedure),
    pg_get_functiondef('official_v3_guard_private.require_open_v1()'::regprocedure),
    pg_get_functiondef('public.official_v3_guard_alarm_status_v1()'::regprocedure);
END
$unsplash_guard_anfang$;
`

const objekte = `-- UNAPPLIED. Append-only nach V8. catalog_status_v1() bleibt der V6-Körper.
-- assert_catalog_v1, require_open_v1 und der Alarm behalten die historische
-- Prüfung und binden zusätzlich bg1_prod_unsplash_budget_v9 ein.
-- Kein COMMIT.

CREATE TABLE official_v3_guard_private.bg1_prod_unsplash_budget_v9 (
  singleton boolean PRIMARY KEY CHECK (singleton),
  predecessor_catalog_digest text NOT NULL CHECK (predecessor_catalog_digest ~ '^[a-f0-9]{64}$'),
  predecessor_baseline_digest text NOT NULL CHECK (predecessor_baseline_digest ~ '^[a-f0-9]{64}$'),
  source_digest text NOT NULL CHECK (source_digest ~ '^[a-f0-9]{64}$'),
  required_generation bigint NOT NULL CHECK (required_generation > 0),
  proof_not_before timestamptz NOT NULL,
  catalog jsonb NOT NULL,
  vorgaenger_katalog jsonb NOT NULL,
  assert_definition text NOT NULL,
  require_definition text NOT NULL,
  alarm_definition text NOT NULL,
  nachfolger_assert_pin text NOT NULL CHECK (nachfolger_assert_pin ~ '^[a-f0-9]{64}$'),
  nachfolger_require_pin text NOT NULL CHECK (nachfolger_require_pin ~ '^[a-f0-9]{64}$'),
  nachfolger_alarm_pin text NOT NULL CHECK (nachfolger_alarm_pin ~ '^[a-f0-9]{64}$')
);
ALTER TABLE official_v3_guard_private.bg1_prod_unsplash_budget_v9 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_guard_private.bg1_prod_unsplash_budget_v9 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE official_v3_guard_private.bg1_prod_unsplash_budget_v9
  FROM PUBLIC, anon, authenticated, service_role;
CREATE POLICY postgres_only ON official_v3_guard_private.bg1_prod_unsplash_budget_v9
  FOR ALL TO postgres USING (true) WITH CHECK (true);
CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON
  official_v3_guard_private.bg1_prod_unsplash_budget_v9 FOR EACH ROW
  EXECUTE FUNCTION official_v3_guard_private.immutable_v1();
CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON
  official_v3_guard_private.bg1_prod_unsplash_budget_v9 FOR EACH STATEMENT
  EXECUTE FUNCTION official_v3_guard_private.immutable_v1();

CREATE FUNCTION official_v3_guard_private.unsplash_budget_schluessel_erlaubt_v1(
  schluessel text, erlaubt oid[], rechte text[]
) RETURNS boolean
LANGUAGE plpgsql STABLE SET search_path TO pg_catalog AS $erlaubt$
DECLARE teile text[];
BEGIN
  IF schluessel = ANY (rechte) THEN RETURN true; END IF;
  IF schluessel ~ '^relation:[0-9]+$' THEN
    RETURN substring(schluessel from '^relation:([0-9]+)$')::oid = ANY (erlaubt);
  ELSIF schluessel ~ '^function:[0-9]+$' THEN
    RETURN substring(schluessel from '^function:([0-9]+)$')::oid = ANY (erlaubt);
  ELSIF schluessel ~ '^attribute:[0-9]+:-?[0-9]+$' THEN
    RETURN substring(schluessel from '^attribute:([0-9]+):')::oid = ANY (erlaubt);
  ELSIF schluessel ~ '^type:[0-9]+$' OR schluessel ~ '^constraint:[0-9]+$' OR schluessel ~ '^policy:[0-9]+$'
    OR schluessel ~ '^default:[0-9]+$' OR schluessel ~ '^index:[0-9]+$' THEN
    RETURN substring(schluessel from '^[a-z]+:([0-9]+)$')::oid = ANY (erlaubt);
  ELSIF schluessel ~ '^rewrite:[0-9]+$' THEN
    RETURN EXISTS (
      SELECT 1 FROM pg_rewrite r
      WHERE r.oid = substring(schluessel from '^rewrite:([0-9]+)$')::oid AND r.ev_class = ANY (erlaubt)
    );
  ELSIF schluessel ~ '^trigger:[0-9]+$' THEN
    RETURN EXISTS (
      SELECT 1 FROM pg_trigger t
      WHERE t.oid = substring(schluessel from '^trigger:([0-9]+)$')::oid
        AND (t.tgrelid = ANY (erlaubt) OR (t.tgisinternal AND t.tgconstraint IN (
          SELECT c.oid FROM pg_constraint c WHERE c.contype = 'f' AND c.conrelid = ANY (erlaubt))))
    );
  ELSIF schluessel ~ '^dependency:[0-9]+:[0-9]+:[0-9]+:[0-9]+:[0-9]+:[0-9]+:[^:]+$'
    OR schluessel ~ '^shared:[0-9]+:[0-9]+:[0-9]+:[0-9]+:[0-9]+:[0-9]+:[^:]+$' THEN
    teile := string_to_array(substring(schluessel from '^[a-z]+:(.*)$'), ':');
    RETURN (CASE WHEN schluessel LIKE 'dependency:%' THEN teile[2] ELSE teile[3] END)::oid = ANY (erlaubt)
      OR (CASE WHEN schluessel LIKE 'dependency:%' THEN teile[5] ELSE teile[6] END)::oid = ANY (erlaubt);
  ELSIF schluessel ~ '^description:[0-9]+:[0-9]+:[0-9]+$' THEN
    RETURN substring(schluessel from '^description:[0-9]+:([0-9]+):')::oid = ANY (erlaubt);
  ELSE
    RETURN false;
  END IF;
END
$erlaubt$;
REVOKE ALL ON FUNCTION official_v3_guard_private.unsplash_budget_schluessel_erlaubt_v1(text, oid[], text[])
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(vorher jsonb, nachher jsonb)
RETURNS boolean
LANGUAGE plpgsql STABLE SET search_path TO pg_catalog AS $delta$
DECLARE
  erlaubt oid[];
  rechte text[];
  geaendert text;
  hinzu text;
  tabelle oid := to_regclass('official_v3_guard_private.bg1_prod_unsplash_budget_v9');
BEGIN
  SELECT coalesce(array_agg(DISTINCT objekt), ARRAY[]::oid[]) INTO erlaubt FROM (
    SELECT tabelle AS objekt
    UNION SELECT to_regprocedure('official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(jsonb,jsonb)')
    UNION SELECT to_regprocedure('official_v3_guard_private.unsplash_budget_schluessel_erlaubt_v1(text,oid[],text[])')
    UNION SELECT to_regprocedure('official_v3_guard_private.assert_catalog_v1()')
    UNION SELECT to_regprocedure('official_v3_guard_private.require_open_v1()')
    UNION SELECT to_regprocedure('public.official_v3_guard_alarm_status_v1()')
    UNION SELECT reltoastrelid FROM pg_class WHERE oid = tabelle AND reltoastrelid <> 0
    UNION SELECT indexrelid FROM pg_index WHERE indrelid = tabelle
      OR indrelid IN (SELECT reltoastrelid FROM pg_class WHERE oid = tabelle AND reltoastrelid <> 0)
    UNION SELECT oid FROM pg_type WHERE typrelid = tabelle
    UNION SELECT typarray FROM pg_type WHERE typrelid = tabelle AND typarray <> 0
    UNION SELECT oid FROM pg_constraint WHERE conrelid = tabelle
    UNION SELECT oid FROM pg_trigger WHERE tgrelid = tabelle
    UNION SELECT oid FROM pg_policy WHERE polrelid = tabelle
    UNION SELECT oid FROM pg_attrdef WHERE adrelid = tabelle
  ) AS eigene(objekt) WHERE objekt IS NOT NULL;
  SELECT coalesce(array_agg(recht.schluessel ORDER BY recht.schluessel), ARRAY[]::text[]) INTO rechte
  FROM (
    SELECT 'shared:' || d.dbid || ':' || d.classid || ':' || d.objid || ':' || d.objsubid
      || ':' || d.refclassid || ':' || d.refobjid || ':' || d.deptype::text AS schluessel
    FROM pg_shdepend d
    JOIN pg_proc p ON p.oid = d.objid AND d.classid = 'pg_proc'::regclass
    JOIN pg_namespace n ON n.oid = p.pronamespace
    JOIN pg_roles r ON r.oid = d.refobjid AND d.refclassid = 'pg_authid'::regclass
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'unsplash_budget_reservieren', 'unsplash_budget_freigeben', 'unsplash_budget_sperren',
        'unsplash_budget_darf_senden', 'unsplash_budget_sendung_schliessen'
      )
      AND r.rolname = 'service_role' AND d.deptype = 'a'
      AND d.dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
  ) AS recht(schluessel);
  IF coalesce(array_length(rechte, 1), 0) IS DISTINCT FROM 5 THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_object_keys(vorher) AS alt(schluessel) WHERE NOT nachher ? alt.schluessel) THEN
    RETURN false;
  END IF;
  FOR geaendert IN
    SELECT each.key FROM jsonb_each(nachher) AS each
    WHERE vorher ? each.key AND each.value IS DISTINCT FROM vorher->each.key
  LOOP
    IF geaendert NOT IN (
      'function:' || to_regprocedure('official_v3_guard_private.assert_catalog_v1()')::oid::text,
      'function:' || to_regprocedure('official_v3_guard_private.require_open_v1()')::oid::text,
      'function:' || to_regprocedure('public.official_v3_guard_alarm_status_v1()')::oid::text
    ) THEN RETURN false; END IF;
    IF EXISTS (
      SELECT 1 FROM jsonb_each(nachher->geaendert) AS feld(schluessel, wert)
      WHERE feld.schluessel <> 'definition'
        AND feld.wert IS DISTINCT FROM (vorher->geaendert)->feld.schluessel
    ) THEN RETURN false; END IF;
  END LOOP;
  FOR hinzu IN SELECT each.key FROM jsonb_each(nachher) AS each WHERE NOT vorher ? each.key LOOP
    IF NOT official_v3_guard_private.unsplash_budget_schluessel_erlaubt_v1(hinzu, erlaubt, rechte) THEN
      RETURN false;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM unnest(rechte) AS recht(schluessel) WHERE NOT nachher ? recht.schluessel OR vorher ? recht.schluessel) THEN
    RETURN false;
  END IF;
  RETURN true;
END
$delta$;
REVOKE ALL ON FUNCTION official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(jsonb, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

${assertNeu};

${requireNeu};

${alarmNeu};
`

writeFileSync(join(hier, 'guard-anfang.sql'), anfang)
writeFileSync(join(hier, 'guard-objekte.sql'), objekte)
console.log('guard-anfang.sql', pin(assertTeil.koerper))
console.log('require', pin(requireTeil.koerper))
console.log('alarm', pin(alarmTeil.koerper))
