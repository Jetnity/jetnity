#!/usr/bin/env node
// Welche Tabellen und RPCs benutzt der Anwendungscode wirklich?
//
// Ein `rg tabellenname` zählt zu viel: `payments` trifft auch die Funktion
// `admin_payments_summary_30d`, `refunds` auch die Route `payments/refund`. Für
// die Entscheidung, ob eine Struktur obsolet ist, reicht das nicht – genau
// diese Entscheidung stand in Phase 1.4b für 29 Tabellen an. Dieses Modul sucht
// deshalb nur nach den Stellen, an denen der Supabase-Client eine Struktur
// tatsächlich anspricht:
//
//   .from('tabelle')      Tabellen- und View-Zugriff
//   .rpc('funktion')      Funktionsaufruf
//
// Migrationen, generierte Typen und die Skripte hier zählen nicht als Verwendung.
//
// Aufruf:
//   npm run db:verwendung             # auflisten
//   npm run db:verwendung -- --pruefen # gegen types/supabase.ts prüfen
//
// `--pruefen` schlägt fehl, sobald der Code eine Struktur anspricht, die es im
// Schema nicht gibt. Die Prüfung liest nur die erzeugte Typdatei und braucht
// deshalb keinen Datenbankzugang – sie läuft in der CI mit.

import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const IGNORIERTE_PFADE = [
  /^supabase\/migrations\//,
  /^scripts\/db\//,
  /^types\/supabase/,
  /^node_modules\//,
  /\.md$/,
]

const QUELL_ENDUNGEN = /\.(ts|tsx|js|jsx|mjs|cjs)$/

/** Alle vom Projekt versionierten Quelldateien. */
function quelldateien() {
  const out = execFileSync('git', ['ls-files'], { encoding: 'utf8' })
  return out
    .split('\n')
    .filter(Boolean)
    .filter((f) => QUELL_ENDUNGEN.test(f))
    .filter((f) => !IGNORIERTE_PFADE.some((re) => re.test(f)))
}

const FROM_RE = /\.from\(\s*['"`]([\w.]+)['"`]/g
const RPC_RE = /\.rpc\(\s*['"`]([\w.]+)['"`]/g

/**
 * Reviewed LOCAL/UNAPPLIED public wrappers. Not a live generated-schema claim
 * and not a generic unknown-RPC exemption. Each name is allowed only from its
 * sourcePath and only while its sqlPath still contains that name.
 */
export const LOCAL_UNAPPLIED_RPCS = Object.freeze([
  ...['official_truth_trip_store_reserve_v1', 'official_truth_trip_store_prepare_v1', 'official_truth_trip_store_snapshot_v1',
    'official_truth_trip_store_finalize_v1', 'official_truth_trip_store_confirm_v1', 'official_truth_trip_store_cleanup_v1'].map(name => Object.freeze({
    name,
    sourcePath: 'lib/readiness/official-truth-accepted-store-trip-integration-1/database-server.ts',
    sqlPath: 'scripts/db/official-truth-accepted-store-trip-integration-1/accepted-store-candidate.sql',
  })),
  ...['trip_regulatory_context_save_v1', 'official_truth_application_pilot_run_v1'].map(name => Object.freeze({
    name,
    sourcePath: 'lib/readiness/official-truth-ch-de-application-pilot-1/database-server.ts',
    sqlPath: 'supabase/migrations/20261013184409_official_truth_ch_de_application_pilot_1.sql',
  })),
  Object.freeze({
    name: 'admin_account_counts_v1',
    sourcePath: 'lib/admin/account-counts-delivery/reader.ts',
    sqlPath: 'scripts/db/admin-account-counts-delivery-1-rpc.sql',
  }),
  ...['admin_cms_inspiration_command_v1', 'admin_cms_inspiration_read_v1',
    'admin_cms_inspiration_confirm_v1', 'cms_inspiration_published_v1'].map(name => Object.freeze({
    name,
    sourcePath: 'lib/admin/content/cms-editor-2/server.ts',
    sqlPath: 'scripts/db/admin-editorial-cms-1/functions-candidate.sql',
  })),
  Object.freeze({
    name: 'cms_inspiration_published_v2',
    sourcePath: 'lib/admin/content/cms-editor-2/server.ts',
    sqlPath: 'scripts/db/admin-service-recovery-20261119/candidate.sql',
  }),
  ...['admin_marketing_drafts_apply_v1', 'admin_marketing_drafts_read_v1'].map(name => Object.freeze({
    name,
    sourcePath: 'lib/admin/marketing/drafts/server.ts',
    sqlPath: 'scripts/db/admin-marketing-drafts-1/functions-candidate.sql',
  })),
  Object.freeze({
    name: 'official_truth_store_accepted_v2',
    sourcePath: 'lib/readiness/official-truth-store-server.ts',
    sqlPath: 'supabase/migrations/20261004010705_official_truth_content_identity_2.sql',
  }),
  Object.freeze({
    name: 'official_truth_store_accepted_fingerprint_v2',
    sourcePath: 'lib/readiness/official-truth-store-server.ts',
    sqlPath: 'supabase/migrations/20261010180000_official_truth_source_fingerprint_protocol_2.sql',
  }),
  Object.freeze({
    name: 'official_truth_source_catalog_v2',
    sourcePath: 'lib/readiness/official-truth-source-catalog-server.ts',
    sqlPath: 'supabase/migrations/20261004010705_official_truth_content_identity_2.sql',
  }),
  Object.freeze({
    name: 'darf_official_truth_freigeben',
    sourcePath: 'lib/readiness/official-truth-fact-entry-authority-server.ts',
    sqlPath: 'supabase/migrations/20261002154952_official_truth_owner_reviewer_capability_1.sql',
  }),
  Object.freeze({
    name: 'official_v3_method_stage_draft_v1',
    sourcePath: 'lib/readiness/official-truth-product-v3/method/human-server.ts',
    sqlPath: 'scripts/db/official-truth-v3-human-method-transport-1/install-candidate.sql',
  }),
  Object.freeze({
    name: 'official_v3_method_approve_v1',
    sourcePath: 'lib/readiness/official-truth-product-v3/method/human-server.ts',
    sqlPath: 'scripts/db/official-truth-v3-human-method-transport-1/install-candidate.sql',
  }),
  Object.freeze({
    name: 'official_v3_method_revoke_v1',
    sourcePath: 'lib/readiness/official-truth-product-v3/method/human-server.ts',
    sqlPath: 'scripts/db/official-truth-v3-human-method-transport-1/install-candidate.sql',
  }),
  Object.freeze({
    name: 'official_v3_method_confirm_operation_v1',
    sourcePath: 'lib/readiness/official-truth-product-v3/method/human-server.ts',
    sqlPath: 'scripts/db/official-truth-v3-human-method-transport-1/install-candidate.sql',
  }),
  // Only these two CH→AT V3 Owner/AAL2 RPCs, and only the reviewed
  // Production PO-Go installer. NOT in generated schema, NOT installed yet.
  ...['official_v3_at_ch_source_approve_v3','official_v3_at_ch_source_confirm_v3'].map(name => Object.freeze({
    name,
    sourcePath: 'lib/readiness/official-truth-at-method-v1/at-source-v3-owner-server.ts',
    sqlPath: 'scripts/db/official-truth-at-source-v3/production-v3-v6.PO-GO-INSTALL.sql',
  })),
  ...['official_v3_guard_review_v1', 'official_v3_guard_retire_v1',
    'official_v3_guard_resume_v1', 'official_v3_guard_confirm_v1'].map(name => Object.freeze({
    name,
    sourcePath: 'lib/readiness/official-truth-product-v3/runtime/guard-server.ts',
    sqlPath: 'scripts/db/official-truth-v3-background-guard-1/upgrade-candidate.sql',
  })),
  Object.freeze({
    name: 'jetnity_production_import_status_v1',
    sourcePath: 'scripts/official-truth-production-import-monitor.mjs',
    sqlPath: 'scripts/db/official-truth-v3-production-import-schedule-1/monitoring.sql',
  }),
])

// Own finite weather registry. The entry/Admin registry and its independent
// historical contract remain unchanged. Both registries use the same strict
// source-file and SQL-file checks; no generated-schema or installed-state claim.
export const WEATHER_LOCAL_UNAPPLIED_RPCS = Object.freeze([
  Object.freeze({ name: 'reisewetter_reservieren_v1',
    sourcePath: 'lib/reisewetter/global-quota-server.ts',
    sqlPath: 'scripts/db/reisewetter-global-1/quota-candidate.sql' }),
])

// Unsplash-Stundenbudget, Option A. SQL ist vorbereitet und auf keiner gehosteten
// Datenbank angewendet. Nur dieser Aufrufer und nur diese Installationsdatei.
export const UNSPLASH_BUDGET_LOCAL_UNAPPLIED_RPCS = Object.freeze([
  Object.freeze({ name: 'unsplash_budget_freigeben',
    sourcePath: 'lib/travel-images/budget-datenbank.ts',
    sqlPath: 'scripts/db/unsplash-budget-1/install.sql' }),
  Object.freeze({ name: 'unsplash_budget_sendung_schliessen',
    sourcePath: 'lib/travel-images/budget-datenbank.ts',
    sqlPath: 'scripts/db/unsplash-budget-1/install.sql' }),
  Object.freeze({ name: 'unsplash_budget_sperren',
    sourcePath: 'lib/travel-images/budget-datenbank.ts',
    sqlPath: 'scripts/db/unsplash-budget-1/install.sql' }),
])

// Wiederherstellungscodes und Freigabe der Zwei-Faktor-Anmeldung. SQL ist vorbereitet und
// auf keiner gehosteten Datenbank angewendet. Nur dieser Aufrufer.
export const MFA_WIEDERHERSTELLUNG_LOCAL_UNAPPLIED_RPCS = Object.freeze([
  'mfa_aal2_durchsetzung',
  'mfa_wiederherstellung_einloesen',
  'mfa_wiederherstellung_ersetzen',
  'mfa_wiederherstellung_loeschen',
  'mfa_wiederherstellung_stand',
  'mfa_wiederherstellung_versuch',
  'mfa_wiederherstellung_vertrag',
].map((name) => Object.freeze({ name,
  sourcePath: ['mfa_aal2_durchsetzung', 'mfa_wiederherstellung_vertrag'].includes(name) ? 'lib/auth/mfa-nachweis.ts' : 'lib/auth/wiederherstellung-dienst.ts',
  sqlPath: 'scripts/db/mfa-wiederherstellung-1/install.sql' })))

// Testkontingent und Abo für KI-Anfragen. SQL ist vorbereitet und auf keiner gehosteten
// Datenbank angewendet. Nur dieser Aufrufer.
export const ABO_KI_LOCAL_UNAPPLIED_RPCS = Object.freeze([
  Object.freeze({ name: 'ki_anfrage_beanspruchen',
    sourcePath: 'lib/modell/kontingent.ts',
    sqlPath: 'scripts/db/abo-ki-kontingent-1/install.sql' }),
])

/** Exact AT Dev-installed public wrapper, absent from generated Production types.
 * This does not represent a Production installation or relax unknown-RPC
 * detection. Only this single route and reviewed SQL candidate are admitted. */
export const AT_DEV_INSTALLED_RPCS = Object.freeze([
  Object.freeze({ name: 'jetnity_source_bound_at_visa_v1',
    sourcePath: 'app/api/readiness/at-visa/route.ts',
    sqlPath: 'scripts/db/official-truth-source-bound-renewal-dev-1/install.sql' }),
])

const RP06_POSITIONEN = Object.freeze({
  name: 'reise_tagespositionen_v1',
  sourcePath: 'lib/trips/rp06-reihenfolge-integration-1/konto.ts',
  sqlPath: 'scripts/db/rp06-reihenfolge-positionsschreibweg-1/install-candidate.sql',
})

function lokaleRpcRegel(name) {
  const kurz = name.replace(/^public\./, '')
  if (kurz === RP06_POSITIONEN.name) return RP06_POSITIONEN
  return [...LOCAL_UNAPPLIED_RPCS, ...WEATHER_LOCAL_UNAPPLIED_RPCS, ...UNSPLASH_BUDGET_LOCAL_UNAPPLIED_RPCS, ...MFA_WIEDERHERSTELLUNG_LOCAL_UNAPPLIED_RPCS, ...ABO_KI_LOCAL_UNAPPLIED_RPCS, ...AT_DEV_INSTALLED_RPCS]
    .find((regel) => regel.name === kurz) ?? null
}

/**
 * Liefert `{ tabellen, rpcs }` – jeweils Name -> Liste der Fundstellen.
 * Tests may inject `dateien` and `lese` instead of walking the live git tree.
 */
export function verwendung(optionen = {}) {
  const tabellen = new Map()
  const rpcs = new Map()
  const dateien = optionen.dateien ?? quelldateien()
  const lese = optionen.lese ?? ((datei) => readFileSync(datei, 'utf8'))

  for (const datei of dateien) {
    let inhalt
    try {
      inhalt = lese(datei)
    } catch {
      continue
    }
    const zeilen = inhalt.split('\n')
    zeilen.forEach((zeile, i) => {
      for (const [re, ziel] of [
        [FROM_RE, tabellen],
        [RPC_RE, rpcs],
      ]) {
        re.lastIndex = 0
        let m
        while ((m = re.exec(zeile))) {
          const name = m[1]
          if (!ziel.has(name)) ziel.set(name, [])
          ziel.get(name).push(`${datei}:${i + 1}`)
        }
      }
    })
  }

  return { tabellen, rpcs }
}

const TYPEN_DATEI = 'types/supabase.ts'

/**
 * Namen der Einträge eines Abschnitts aus der erzeugten Typdatei.
 *
 * Die Datei ist stabil eingerückt: Abschnitte stehen auf vier Leerzeichen, ihre
 * Einträge auf sechs. Das reicht, um die Namen ohne TypeScript-Parser zu lesen.
 * Was nach dem Doppelpunkt folgt, ist gleichgültig – eine Funktion mit mehreren
 * Signaturen beginnt ihre Vereinigung erst in der nächsten Zeile.
 */
function namenAusTypen(inhalt, abschnitt) {
  const zeilen = inhalt.split('\n')
  const start = zeilen.findIndex((z) => z === `    ${abschnitt}: {`)
  if (start < 0) return new Set()

  const namen = new Set()
  for (let i = start + 1; i < zeilen.length; i++) {
    if (zeilen[i] === '    }') break
    const treffer = zeilen[i].match(/^ {6}"?([A-Za-z_][\w]*)"?:/)
    if (treffer) namen.add(treffer[1])
  }
  return namen
}

function sqlDateiPruefen(regel, optionen) {
  const vorhanden =
    optionen.sqlVorhanden?.(regel.sqlPath) ?? existsSync(regel.sqlPath)
  if (!vorhanden) return { ok: false, grund: 'missing-sql' }
  const inhalt = optionen.sqlInhalt?.(regel.sqlPath) ?? readFileSync(regel.sqlPath, 'utf8')
  if (!inhalt.includes(regel.name)) return { ok: false, grund: 'missing-sql' }
  return { ok: true }
}

/** Vergleicht die Fundstellen im Code mit dem Schema und liefert die Befunde. */
export function pruefe(optionen = {}) {
  const { tabellen, rpcs } = verwendung(optionen)
  const inhalt = optionen.typenInhalt ?? readFileSync(TYPEN_DATEI, 'utf8')

  const bekannteTabellen = new Set([
    ...namenAusTypen(inhalt, 'Tables'),
    ...namenAusTypen(inhalt, 'Views'),
  ])
  const bekannteFunktionen = namenAusTypen(inhalt, 'Functions')

  const befunde = []
  const lokaleUnapplied = []
  for (const [art, benutzt, bekannt] of [
    ['Tabelle', tabellen, bekannteTabellen],
    ['RPC', rpcs, bekannteFunktionen],
  ]) {
    for (const [name, stellen] of [...benutzt.entries()].sort()) {
      // Ein Schemapräfix kommt in der Typdatei nicht vor; nur `public` zählt.
      const kurz = name.replace(/^public\./, '')
      if (bekannt.has(kurz)) continue

      if (art === 'RPC') {
        const regel = lokaleRpcRegel(name)
        if (regel) {
          const fremd = stellen.filter((stelle) => !stelle.startsWith(`${regel.sourcePath}:`))
          if (fremd.length > 0) {
            befunde.push({ art, name, stellen: fremd, grund: 'wrong-source' })
            continue
          }
          const sql = sqlDateiPruefen(regel, optionen)
          if (!sql.ok) {
            befunde.push({ art, name, stellen, grund: sql.grund })
            continue
          }
          lokaleUnapplied.push({
            art,
            name: regel.name,
            stellen,
            sourcePath: regel.sourcePath,
            sqlPath: regel.sqlPath,
            classification: AT_DEV_INSTALLED_RPCS.includes(regel)
              ? 'DEV-INSTALLED/PRODUCTION-UNAPPLIED' : 'LOCAL/UNAPPLIED',
          })
          continue
        }
      }

      befunde.push({ art, name, stellen })
    }
  }
  return { befunde, lokaleUnapplied, bekannteTabellen, bekannteFunktionen }
}

function main() {
  if (process.argv.includes('--pruefen')) {
    const { befunde, lokaleUnapplied, bekannteTabellen, bekannteFunktionen } = pruefe()
    if (befunde.length === 0) {
      console.log(
        `Jede angesprochene generierte Struktur existiert – geprüft gegen ${bekannteTabellen.size} Tabellen/Views und ${bekannteFunktionen.size} Funktionen in ${TYPEN_DATEI}.`,
      )
      for (const lokal of lokaleUnapplied) {
        console.log(
          `LOCAL/UNAPPLIED ${lokal.art} ${lokal.name} from ${lokal.sourcePath} → ${lokal.sqlPath} (not in generated schema)`,
        )
      }
      return
    }
    console.error(`${befunde.length} Zugriff(e) auf Strukturen, die es im Schema nicht gibt:\n`)
    for (const { art, name, stellen, grund } of befunde) {
      console.error(`  ${art} ${name}${grund ? ` [${grund}]` : ''}`)
      for (const stelle of stellen) console.error(`    ${stelle}`)
    }
    console.error(
      `\nEntweder zeigt der Code auf den falschen Namen, oder die Struktur fehlt in einer Migration.`,
    )
    process.exit(1)
  }

  const { tabellen, rpcs } = verwendung()
  for (const [titel, map] of [
    ['Tabellen / Views', tabellen],
    ['RPCs', rpcs],
  ]) {
    console.log(`\n=== ${titel} (${map.size}) ===`)
    for (const [name, stellen] of [...map.entries()].sort()) {
      const lokal = titel === 'RPCs' && lokaleRpcRegel(name)
      const marke = lokal ? ` ${AT_DEV_INSTALLED_RPCS.includes(lokal)
        ? 'DEV-INSTALLED/PRODUCTION-UNAPPLIED' : 'LOCAL/UNAPPLIED'} (not in generated schema)` : ''
      console.log(
        `  ${name.padEnd(34)} ${stellen.length}x${marke}  ${stellen.slice(0, 3).join('  ')}`,
      )
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main()

