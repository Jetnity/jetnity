// Ausschliesslich ein eigener Wegwerfcluster über Unix-Socket. Keine URL, kein Pool.
import 'server-only'
import { execFileSync } from 'node:child_process'
import { Client } from 'pg'
import { z } from 'zod'
import {
  assertOwnedLocalProofCluster, findLocalPgBins, startLocalProofCluster,
} from '@/scripts/db/official-truth-integrated-pilot-1/local-cluster'
import { identitaetSqlWerte } from '@/lib/abo/stripe/integration/identitaet'
import type { EreignisZeile, VerarbeitungsEingabe } from '@/lib/abo/stripe/integration/speicher'
import type { IntegrationsPorts, Schreibadapter } from '@/lib/abo/stripe/integration/verarbeitung'
import {
  persistenzFehlerErzeugen, persistenzFehlerNachSchreibport,
  type PersistenzFehler, type SchreibvorgangKontext,
} from '@/lib/abo/stripe/integration/persistenzfehler'
import type { Lesequelle } from '@/lib/jetnity-pro/lesen-server'
import { kontoDaten, adminDaten } from './projektion'
import type { Zuordnung } from './dienst'

const paket = 'scripts/db/stripe-ereignisvertrag-1'
const basis = 'scripts/db/abo-ki-kontingent-1'
const migrationen = [
  '20260818040000_modellnutzung', '20260819010000_modell_kontingent_nur_server',
  '20260820040000_modell_reiseaenderung', '20260917090000_modell_reisebegleiter',
]
const ausgang = z.object({
  ok: z.literal(true), ausgang: z.enum(['VERARBEITET', 'IGNORIERT', 'WIEDERHOLUNG']),
  ereignis_geschrieben: z.boolean(), abo_geaendert: z.boolean(), abo_gueltig: z.boolean(),
  uebernahme: z.enum(['UEBERNOMMEN', 'UNVERAENDERT', 'VERALTET', 'WIDERSPRUCH']).nullable(),
})

function parameter(e: VerarbeitungsEingabe) {
  const i = identitaetSqlWerte(e.identitaet)
  return [
    e.ereignisId, e.ereignisTyp, e.ereignisIdentitaet, i.objektArt, i.objektArtLage,
    i.kunde, i.kundeLage, i.abo, i.aboLage, i.ereignisErstellt, i.statusRoh, i.statusRohLage,
    i.periodeAb, i.periodeAbLage, i.periodeBis, i.periodeBisLage, i.cancelAtPeriodEnd,
    i.cancelAtPeriodEndLage, i.pauseCollectionLage, i.pauseVerhalten, i.pauseVerhaltenLage,
    i.pauseWiederaufnahme, i.pauseWiederaufnahmeLage, e.fingerabdruck, e.status,
    e.gueltigAb, e.gueltigBis, e.anbieterStand,
  ]
}

const dienstrolle = `SET LOCAL ROLE service_role; SET LOCAL request.jwt.claims = '{"role":"service_role"}'`

// S3/R7: Ein und derselbe Adapter führt die Transaktion und bewertet den Fehler.
// Nur ein bestätigter Rollback auf diesem Kanal stellt einen einmaligen Nachweis aus.
function schreibadapter(verbinden: () => Promise<Client>): Schreibadapter {
  const nachweise = new WeakMap<PersistenzFehler, SchreibvorgangKontext>()
  const begonnen = new WeakSet<SchreibvorgangKontext>()
  const codes = { JT001: 'WIDERSPRUCH', JT002: 'ZUORDNUNG', JT003: 'EVIDENZ' } as const
  return {
    async dauerhaftVerarbeiten(e, kontext) {
      if (!Object.isFrozen(kontext) || begonnen.has(kontext)) throw new Error()
      begonnen.add(kontext)
      const db = await verbinden()
      let phase: 'BEGINN' | 'VOR_COMMIT' | 'COMMIT_GESENDET' = 'BEGINN'
      try {
        await db.query('BEGIN')
        phase = 'VOR_COMMIT'
        await db.query(dienstrolle)
        const werte = parameter(e)
        const platzhalter = werte.map((_, n) => '$' + (n + 1)).join(',')
        const { rows } = await db.query(`SELECT public.stripe_ereignis_verarbeiten(${platzhalter}) AS resultat`, werte)
        const r = ausgang.parse(rows[0].resultat)
        phase = 'COMMIT_GESENDET'
        if ((await db.query('COMMIT')).command !== 'COMMIT') throw new Error()
        return {
          ok: true, ausgang: r.ausgang, aboGueltig: r.abo_gueltig, aboGeaendert: r.abo_geaendert,
          ereignisGeschrieben: r.ereignis_geschrieben, uebernahme: r.uebernahme,
        }
      } catch (fehler) {
        if (phase === 'VOR_COMMIT' && (await db.query('ROLLBACK')).command === 'ROLLBACK') {
          const sqlstate = fehler instanceof Error && 'code' in fehler && typeof fehler.code === 'string' ? fehler.code : null
          const code = sqlstate === 'JT001' || sqlstate === 'JT002' || sqlstate === 'JT003' ? codes[sqlstate] : null
          const nachweis = persistenzFehlerErzeugen({ phase, sqlstate, code: code ?? 'UNVERAENDERT' })
          nachweise.set(nachweis, kontext)
          throw nachweis
        }
        throw persistenzFehlerNachSchreibport(fehler, kontext)
      } finally {
        await db.end()
      }
    },
    schreibfehlerPruefen(wert, kontext) {
      const nachweis = wert as PersistenzFehler
      if (nachweise.get(nachweis) === kontext && nachweise.delete(nachweis)) return nachweis
      return persistenzFehlerNachSchreibport(wert, kontext)
    },
  }
}

export function lokaleDatenbank() {
  const cluster = startLocalProofCluster()
  const psql = findLocalPgBins()!.psql
  function datei(pfad: string) {
    assertOwnedLocalProofCluster(cluster)
    execFileSync(psql, ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', cluster.socket,
      '-p', String(cluster.port), '-U', cluster.user, '-d', cluster.database, '-f', pfad], { stdio: 'pipe' })
  }
  async function verbinden() {
    assertOwnedLocalProofCluster(cluster)
    const db = new Client({ host: cluster.socket, database: cluster.database, port: cluster.port,
      user: cluster.user, ssl: false, connectionTimeoutMillis: 5000 })
    await db.connect()
    return db
  }
  async function sql<T>(text: string, werte: unknown[] = []) {
    const db = await verbinden()
    try {
      const antwort = await db.query(text, werte)
      return antwort.rows as T[]
    } finally {
      await db.end()
    }
  }

  const zuordnung: Zuordnung = {
    async lesen(konto) {
      const [stand] = await sql<{
        konto: string; kunde: string | null; belegt: boolean
      }>(`SELECT u.id AS konto, k.kunde_ref AS kunde,
        EXISTS (SELECT FROM stripe_ereignis_private.abos b
          LEFT JOIN abo_private.abos a ON a.anbieter_ref=b.abo_ref AND a.anbieter='stripe' AND a.konto=b.konto
          WHERE b.konto=u.id AND (a.status IS NULL OR a.status <> 'beendet')) AS belegt
        FROM auth.users u LEFT JOIN stripe_ereignis_private.kunden k ON k.konto=u.id
        WHERE u.id=$1 AND stripe_ereignis_private.konto_aktiv(u.id)`, [konto])
      return stand ?? null
    },
    async binden(konto, kunde, abo) {
      const db = await verbinden()
      try {
        await db.query('BEGIN')
        await db.query(dienstrolle)
        await db.query('SELECT public.stripe_identitaet_binden($1,$2,$3)', [konto, kunde, abo])
        await db.query('COMMIT')
      } finally {
        await db.end()
      }
    },
  }

  function ports(anbieterStandLesen: IntegrationsPorts['anbieterStandLesen']): IntegrationsPorts {
    return {
      anbieterStandLesen,
      schreibadapter: schreibadapter(verbinden),
      async identitaetLesen({ kunde, abo }) {
        const [zeile] = await sql<{ konto: string }>(`SELECT konto FROM stripe_ereignis_private.abos
          JOIN stripe_ereignis_private.kunden USING (kunde_ref,konto)
          WHERE kunde_ref=$1 AND abo_ref=$2 AND stripe_ereignis_private.konto_aktiv(konto)`, [kunde, abo])
        return zeile ?? null
      },
      async ereignisLesen(id) {
        const [zeile] = await sql<{ eintrag: EreignisZeile }>(EREIGNIS, [id])
        return zeile?.eintrag ?? null
      },
      async fingerabdruckBilden(e) {
        const [zeile] = await sql<{ hash: string }>(
          'SELECT stripe_ereignis_private.fingerabdruck_bilden($1,$2,$3,$4,$5,$6,$7,$8) AS hash',
          [e.ereignisId, e.ereignisTyp, e.kunde, e.abo, e.status, e.gueltigAb, e.gueltigBis, e.anbieterStand],
        )
        return zeile.hash
      },
    }
  }

  function quelle(details: (abo: string, kunde: string) => unknown, fehler: () => unknown): Lesequelle {
    async function abos(konto: string | null) {
      const zeilen = await sql<{ stand: { anbieterRef: string }; kunde: string | null }>(`
        SELECT json_build_object('anbieter',a.anbieter,'anbieterRef',a.anbieter_ref,'konto',a.konto,
          'status',a.status,'gueltigAb',a.gueltig_ab,'gueltigBis',a.gueltig_bis,'anbieterStand',a.anbieter_stand) AS stand,
          b.kunde_ref AS kunde
        FROM abo_private.abos a LEFT JOIN stripe_ereignis_private.abos b
          ON a.anbieter='stripe' AND b.konto=a.konto AND b.abo_ref=a.anbieter_ref
        WHERE ($1::uuid IS NULL OR a.konto=$1) ORDER BY a.gueltig_bis DESC, a.anbieter_ref`, [konto])
      return zeilen.map(({ stand, kunde }) => ({ stand, details: kunde ? details(stand.anbieterRef, kunde) : null }))
    }
    return {
      async kontoLesen(konto) {
        const stand = await zuordnung.lesen(konto)
        if (!stand) throw new Error()
        const [regel] = await sql<{ gesamt: number; verbraucht: number }>(`
          SELECT gratis_anfragen AS gesamt, (SELECT count(*)::int FROM abo_private.ki_verbrauch
            WHERE konto=$1 AND basis='gratis') AS verbraucht FROM abo_private.ki_regel`, [konto])
        return kontoDaten({ konto, ...regel, portal: Boolean(stand.kunde), abos: await abos(konto) }, konto)
      },
      async adminLesen() { return adminDaten({ abos: await abos(null), fehler: fehler() }) },
    }
  }

  return {
    sql, ports, zuordnung, quelle, stop: cluster.stop,
    async vorbereiten(konten: string[]) {
      await sql(`
        CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
        CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
        CREATE TABLE auth.users (id uuid PRIMARY KEY, is_anonymous boolean NOT NULL DEFAULT false, deleted_at timestamptz);
        CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS 'SELECT NULL::uuid';
        CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role' $$;
        CREATE FUNCTION public.darf_betrieb_lesen() RETURNS boolean LANGUAGE sql AS 'SELECT false';`)
      for (const name of migrationen) datei('supabase/migrations/' + name + '.sql')
      for (const ort of [basis, paket]) {
        datei(ort + '/install.sql')
        datei(ort + '/nachpruefung.sql')
      }
      await sql('INSERT INTO auth.users(id) SELECT unnest($1::uuid[])', [konten])
    },
    // Lokaler Nachweis des kanonischen Produktentscheids. Keine Modellanfrage.
    async entscheidung(konto: string, finger: string) {
      const db = await verbinden()
      try {
        await db.query('BEGIN')
        await db.query(dienstrolle)
        const { rows } = await db.query(`SELECT public.ki_anfrage_beanspruchen('reisevorschlag','gpt-5.6-terra',$1,$2) AS wert`, [konto, finger])
        await db.query('COMMIT')
        return rows[0].wert as { entscheidung: string; basis?: string }
      } finally {
        await db.end()
      }
    },
    kontingentFixture() { datei(basis + '/freigabe.sql') },
  }
}

// Vollständige dauerhafte S3-Identität einschliesslich NULL/FEHLEND und Mikrosekunden.
const EREIGNIS = `SELECT json_build_object(
  'ereignisId', ereignis_id,
  'ereignisTyp', ereignis_typ,
  'kunde', kunde_ref,
  'abo', abo_ref,
  'status', status,
  'gueltigAb', CASE WHEN gueltig_ab IS NULL THEN NULL ELSE to_char(gueltig_ab AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') END,
  'gueltigBis', CASE WHEN gueltig_bis IS NULL THEN NULL ELSE to_char(gueltig_bis AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') END,
  'anbieterStand', CASE WHEN anbieter_stand IS NULL THEN NULL ELSE to_char(anbieter_stand AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') END,
  'fingerabdruck', fingerabdruck,
  'ereignisIdentitaet', ereignis_identitaet,
  'ausgang', ausgang,
  'konto', konto,
  'uebernahme', uebernahme,
  'identitaet', json_build_object(
    'format', identitaet_format,
    'ereignisId', ereignis_id,
    'ereignisTyp', ereignis_typ,
    'objektArt', json_build_object('lage', objekt_art_lage, 'wert', objekt_art),
    'kunde', json_build_object('lage', kunde_lage, 'wert', kunde_ref),
    'abo', json_build_object('lage', abo_lage, 'wert', abo_ref),
    'ereignisErstellt', to_char(ereignis_erstellt AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'statusRoh', json_build_object('lage', status_roh_lage, 'wert', status_roh),
    'periodeAb', json_build_object('lage', periode_ab_lage, 'wert', CASE WHEN periode_ab_roh IS NULL THEN NULL ELSE to_char(periode_ab_roh AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END),
    'periodeBis', json_build_object('lage', periode_bis_lage, 'wert', CASE WHEN periode_bis_roh IS NULL THEN NULL ELSE to_char(periode_bis_roh AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END),
    'cancelAtPeriodEnd', json_build_object('lage', cancel_at_period_end_lage, 'wert', cancel_at_period_end),
    'pauseCollection', json_build_object('lage', pause_collection_lage, 'wert', NULL),
    'pauseVerhalten', json_build_object('lage', pause_verhalten_lage, 'wert', pause_verhalten),
    'pauseWiederaufnahme', json_build_object('lage', pause_wiederaufnahme_lage, 'wert', CASE WHEN pause_wiederaufnahme IS NULL THEN NULL ELSE to_char(pause_wiederaufnahme AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END)
  )
) AS eintrag FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = $1`
