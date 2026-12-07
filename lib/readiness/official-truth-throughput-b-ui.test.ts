import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import OfficialTruthThroughputB, { ThroughputErgebnis } from '@/components/readiness/OfficialTruthThroughputB'
import { THROUGHPUT_COUNTER, THROUGHPUT_ISSUE_REF } from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/contract'
import { createV3VisitorController, type V3VisitorLoad, type V3VisitorUiState } from '@/lib/readiness/official-truth-product-v3/visitor/controller'
import { locatorLabelsMatchLaunchSlots, projectThroughputReadings, regimeMatchesPassport } from '@/lib/readiness/official-truth-throughput-b-ui/project'
import { panelToVisitorView, publicThroughputLoad, THROUGHPUT_UNAVAILABLE, type ThroughputVisitorView } from '@/lib/readiness/official-truth-throughput-b-ui/view'
import type { V3VisitorInput } from '@/lib/readiness/official-truth-product-v3/contract'
import { SYNTHETIC_RETRIEVED_AT, SYNTHETIC_REVIEWED_AT, SYNTHETIC_SOURCE, syntheticQuote, syntheticReading } from '../../scripts/official-truth-throughput-b-ui/fixtures'

const FORBIDDEN = 'official-truth-v3-throughput-read-contract-a-1'
const QUOTE = {
  CH: syntheticQuote('CH'),
  DE: syntheticQuote('DE'),
  AT: syntheticQuote('AT'),
} as const

function sourceFiles(directory: string): string[] {
  const found: string[] = []
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue
      const path = join(current, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/\.(ts|tsx)$/.test(entry.name)) found.push(path)
    }
  }
  if (existsSync(directory)) walk(directory)
  return found
}

function markup(readings: readonly unknown[], passports: readonly string[], surface: 'public' | 'dev-harness' = 'dev-harness', synthetic = true) {
  const panel = projectThroughputReadings(readings, { surface, synthetic, passports })
  const input: V3VisitorInput = { destinationCountryCode: 'AT', citizenshipCountryCodes: [...passports] as V3VisitorInput['citizenshipCountryCodes'] }
  return renderToStaticMarkup(React.createElement(ThroughputErgebnis, { view: panelToVisitorView(input, panel), surface }))
}

function slicePassport(html: string, passport: string): string {
  const marker = `data-throughput-scope="${passport}-AT"`
  const start = html.indexOf(marker)
  assert.ok(start >= 0, passport)
  const next = html.indexOf('data-throughput-scope=', start + marker.length)
  const sources = html.indexOf('data-throughput-sources', start)
  const ends = [next, sources].filter((index) => index >= 0)
  const end = ends.length ? Math.min(...ends) : html.length
  return html.slice(start, end)
}

test('the public entry stays closed and does not take over the read-contract module', () => {
  assert.equal(THROUGHPUT_COUNTER, 1358)
  assert.equal(THROUGHPUT_ISSUE_REF, '1319')
  assert.equal(locatorLabelsMatchLaunchSlots(), true)
  assert.equal(regimeMatchesPassport('CH', 'ch_fza_free_movement'), true)
  assert.equal(regimeMatchesPassport('DE', 'eu_free_movement'), true)
  assert.equal(regimeMatchesPassport('AT', 'own_state'), true)
  const page = readFileSync('app/(public)/einreise/page.tsx', 'utf8')
  const checker = readFileSync('components/readiness/EinreiseLaenderpruefer.tsx', 'utf8')
  assert.match(page, /selectedAtVisitorPresentationPreview\(\)/)
  assert.match(page, /selectedAtVisitorProductionPresentation\(\)/)
  assert.doesNotMatch(page, /OfficialTruthThroughputB|dev-harness|official-truth-v3-throughput-read-contract-a-1/)
  assert.match(checker, /loadChDeVisa/)
  assert.match(checker, /loadAtVisa/)
  assert.doesNotMatch(checker, /AtOfficialGuidance/)
  assert.match(checker, /sicht\.zielCode === 'AT' && !atVisitorPreview && !atApprovedCopy/)
  assert.match(checker, /data-throughput-separated="closed"/)
  assert.match(checker, /EinreiseKundenanzeige/)
  assert.match(checker, /NextEightOfficialGuidance/)
  assert.equal(readFileSync('lib/readiness/einreise-kundenanzeige.ts', 'utf8').includes(FORBIDDEN), false)
  for (const file of sourceFiles('app').concat(sourceFiles('components'))) {
    assert.equal(readFileSync(file, 'utf8').includes(FORBIDDEN), false, file)
  }
  const vercel = readFileSync('vercel.json', 'utf8')
  assert.match(vercel, /"main": false/)
  assert.match(vercel, /"official-truth-throughput-\*": false/)
  assert.doesNotMatch(vercel, /"official-truth-throughput-a-20261128"/)
  assert.doesNotMatch(vercel, /"official-truth-throughput-b-20261128"/)
  const deploymentEnabled = JSON.parse(vercel).git.deploymentEnabled
  assert.equal(deploymentEnabled.main, false)
  assert.equal(deploymentEnabled['fix/unsplash-license-referral'], false)
  assert.equal(deploymentEnabled['official-truth-throughput-*'], false)
  assert.deepEqual(Object.keys(deploymentEnabled), [
    'main', 'fix/unsplash-license-referral', 'official-truth-throughput-*',
  ])
  const html = renderToStaticMarkup(React.createElement(OfficialTruthThroughputB))
  assert.equal((html.match(/data-throughput-slot="/g) ?? []).length, 10)
  assert.equal((html.match(/data-throughput-research="hidden"/g) ?? []).length, 10)
  assert.match(html, /data-throughput-flag="off"/)
  assert.match(html, /<details/)
  assert.match(html, /Pflichtthemen/)
  assert.match(html, /Zusätzliche Hinweise/)
  assert.match(html, /Diese Hinweise können je nach Reise verpflichtend sein/)
  assert.match(html, /Derzeit nicht verfügbar bedeutet: nicht bestätigt/)
  assert.doesNotMatch(html, /Hinweise sind keine Pflicht|Zusätzliche Hinweise sind keine Pflicht/)
  assert.match(html, /Prüfdatum: Derzeit nicht verfügbar/)
  assert.match(html, /Es liegt noch keine freigegebene Prüfung vor/)
  assert.doesNotMatch(html, /1970|01\.01\.1970/)
  assert.match(html, new RegExp(`Aktuelle Auskunft: ${THROUGHPUT_UNAVAILABLE}`))
  assert.doesNotMatch(html, /Synthetischer Forschungsbeleg|bmi\.gv\.at|third_country|Drittstaat|read_at_v1|ß|Formular ausfüllen|Online beantragen/)
})

test('public projection drops research text, bad shapes, foreign urls and third-country regimes', async () => {
  const evidenced = markup([syntheticReading('CH')], ['CH'], 'public')
  assert.equal((evidenced.match(/data-throughput-research="hidden"/g) ?? []).length, 10)
  assert.doesNotMatch(evidenced, /Synthetischer Forschungsbeleg|bmi\.gv\.at/)
  const closed = await publicThroughputLoad({ destinationCountryCode: 'AT', citizenshipCountryCodes: ['CH', 'DE'] }, new AbortController().signal)
  const daten = closed.daten as ThroughputVisitorView | null
  assert.equal(daten?.throughput.passports.length, 2)
  assert.ok(daten?.throughput.passports.every((group) => group.slots.every((slot) => slot.researchQuote === null)))
  for (const broken of [
    syntheticReading('DE', { availability: 'available_research', ruleText: QUOTE.DE, missing: null, sourceUrl: 'https://example.com/visa', retrievedAt: SYNTHETIC_RETRIEVED_AT, regime: 'eu_free_movement' }),
    syntheticReading('DE', { availability: 'available_research', ruleText: QUOTE.DE, missing: null, sourceUrl: SYNTHETIC_SOURCE, retrievedAt: SYNTHETIC_RETRIEVED_AT, regime: 'third_country' }),
    syntheticReading('DE', { availability: 'available_research', ruleText: QUOTE.DE, missing: null, sourceUrl: SYNTHETIC_SOURCE, retrievedAt: SYNTHETIC_RETRIEVED_AT, regime: null }),
    syntheticReading('DE', { availability: 'available_research', ruleText: QUOTE.DE, missing: null, sourceUrl: 'javascript:alert(1)', retrievedAt: SYNTHETIC_RETRIEVED_AT, regime: 'eu_free_movement' }),
    { qualifiedFact: true },
    null,
  ]) {
    const html = markup([broken], ['DE'])
    assert.equal((html.match(/data-throughput-research="shown"/g) ?? []).length, 0, JSON.stringify(broken)?.slice(0, 80))
    assert.doesNotMatch(html, /example\.com|javascript:|third_country|Drittstaat/)
  }
})

test('CH, DE and AT stay separate, with source and dates only on an evidenced field', () => {
  const html = markup([
    syntheticReading('CH'),
    syntheticReading('DE'),
    syntheticReading('AT'),
  ], ['CH', 'DE', 'AT'])
  assert.match(html, /data-throughput-banner="synthetic"/)
  assert.match(html, /Keine echte Einreiseauskunft/)
  assert.doesNotMatch(html, /ß|Drittstaat|third_country/)
  const ch = slicePassport(html, 'CH')
  const de = slicePassport(html, 'DE')
  const at = slicePassport(html, 'AT')
  assert.match(ch, /Visum oder Genehmigung\. Derzeit nicht verfügbar\./)
  assert.equal((ch.match(/data-throughput-research="hidden"/g) ?? []).length, 10)
  assert.doesNotMatch(ch, new RegExp(`${QUOTE.CH}|${QUOTE.DE}|${QUOTE.AT}`))
  assert.match(de, /Visum oder Genehmigung\. Derzeit nicht verfügbar\./)
  assert.doesNotMatch(de, new RegExp(`${QUOTE.DE}|Freizügigkeit Schweiz|Eigenstaat`))
  assert.match(at, /data-throughput-scope-note="own-state"/)
  assert.match(at, /Eigenstaat/)
  assert.doesNotMatch(at, new RegExp(`${QUOTE.AT}|Freizügigkeit Schweiz|EU-Freizügigkeit`))
  const sources = html.slice(html.indexOf('data-throughput-sources'))
  assert.match(sources, new RegExp(QUOTE.CH))
  assert.match(sources, new RegExp(QUOTE.DE))
  assert.match(sources, new RegExp(QUOTE.AT))
  assert.match(sources, /data-throughput-passport="CH"/)
  assert.match(sources, /data-throughput-passport="DE"/)
  assert.match(sources, /data-throughput-passport="AT"/)
  assert.match(sources, /Freizügigkeit Schweiz \(FZA\)/)
  assert.match(sources, /EU-Freizügigkeit/)
  assert.match(sources, /16\.11\.2026, 19:45 UTC/)
  assert.match(sources, /28\.11\.2026, 12:00 UTC/)
  assert.match(sources, new RegExp(SYNTHETIC_SOURCE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  assert.equal((html.match(/data-throughput-sources/g) ?? []).length, 1)
  assert.doesNotMatch(html, /Formular ausfüllen|Online beantragen/)
  assert.match(html, new RegExp(`Aktuelle Auskunft: ${THROUGHPUT_UNAVAILABLE}`))
  const supported = markup([syntheticReading('CH', {
    availability: 'available_research', ruleText: QUOTE.CH, missing: null, sourceUrl: SYNTHETIC_SOURCE,
    retrievedAt: SYNTHETIC_RETRIEVED_AT, regime: 'ch_fza_free_movement',
    supportingSourceUrl: 'https://www.bmeia.gv.at/oeb-bern/reise-nach-oesterreich/einreise-und-aufenthalt/wie-stelle-ich-einen-antrag/',
    supportingRetrievedAt: '2026-11-17T08:15:00.000Z', supportingRuleText: 'Synthetischer weiterer Beleg ohne Rechtswirkung.',
  })], ['CH'])
  assert.match(supported, /Weiterer Beleg, nicht mit der Pflicht vermischt/)
  assert.match(supported, /Weitere Quelle/)
  assert.match(supported, /Abrufdatum des weiteren Belegs: 17\.11\.2026, 08:15 UTC/)
  assert.match(supported, /Abrufdatum: 16\.11\.2026, 19:45 UTC/)
  const missingReview = syntheticReading('CH') as { reviewedAt: null }
  missingReview.reviewedAt = null
  const undated = markup([missingReview], ['CH'])
  const undatedSources = undated.slice(undated.indexOf('data-throughput-sources'))
  assert.match(undatedSources, /Prüfdatum: Derzeit nicht verfügbar/)
  assert.match(undatedSources, /Abrufdatum: 16\.11\.2026, 19:45 UTC/)
  const health = syntheticReading('CH') as { slots: Array<Record<string, unknown>>, partialCore: number }
  health.slots[3] = {
    ...health.slots[3], availability: 'available_research', ruleText: 'Synthetische Gesundheit ohne Rechtswirkung.',
    missing: null, sourceUrl: SYNTHETIC_SOURCE, retrievedAt: SYNTHETIC_RETRIEVED_AT, regime: 'ch_fza_free_movement',
  }
  health.partialCore = 2
  const healthHtml = markup([health], ['CH'])
  assert.doesNotMatch(healthHtml, /Synthetische Gesundheit ohne Rechtswirkung/)
  assert.match(slicePassport(healthHtml, 'CH'), /Gesundheit\. Derzeit nicht verfügbar\./)
  const lex = markup([syntheticReading('DE', {
    availability: 'available_research', ruleText: QUOTE.DE, missing: null,
    sourceUrl: 'https://eur-lex.europa.eu/legal-content/DE/TXT/',
    retrievedAt: SYNTHETIC_RETRIEVED_AT, regime: 'eu_free_movement',
  })], ['DE'])
  assert.match(lex, /eur-lex\.europa\.eu/)
  assert.match(slicePassport(lex, 'DE'), /Visum oder Genehmigung\. Derzeit nicht verfügbar\./)
  assert.doesNotMatch(lex, /Formular ausfüllen|Online beantragen/)
})

test('expired, contradictory, French hold and a script-like quote never become the current answer', () => {
  const expired = markup([syntheticReading('CH', {
    availability: 'unavailable', ruleText: null, missing: 'historical_expired', sourceUrl: null, retrievedAt: null, regime: null,
  }, { partialCore: 0 })], ['CH'])
  assert.match(expired, /Dieser Beleg ist nicht der aktuelle Stand/)
  assert.doesNotMatch(expired, /data-throughput-research="shown"|Synthetischer Forschungsbeleg/)
  const conflict = markup([syntheticReading('DE'), syntheticReading('DE')], ['DE'])
  assert.match(conflict, /Die Angaben widersprechen sich und werden nicht angezeigt/)
  assert.doesNotMatch(conflict, /data-throughput-research="shown"/)
  const wrongRegime = markup([syntheticReading('AT', {
    availability: 'available_research', ruleText: QUOTE.AT, missing: null, sourceUrl: SYNTHETIC_SOURCE,
    retrievedAt: SYNTHETIC_RETRIEVED_AT, regime: 'eu_free_movement',
  })], ['AT'])
  assert.doesNotMatch(wrongRegime, /data-throughput-research="shown"|EU-Freizügigkeit/)
  assert.match(wrongRegime, /Eigenstaat/)
  const france = markup([syntheticReading('CH')], ['FR'])
  assert.match(france, /Frankreich bleibt zurückgestellt/)
  assert.doesNotMatch(france, /Synthetischer Forschungsbeleg|Freizügigkeit Schweiz|Drittstaat/)
  const scripted = syntheticReading('CH', {
    availability: 'available_research',
    ruleText: 'Synthetisch <script>alert(1)</script> ohne Rechtswirkung.',
    missing: null,
    sourceUrl: SYNTHETIC_SOURCE,
    retrievedAt: SYNTHETIC_RETRIEVED_AT,
    regime: 'ch_fza_free_movement',
  })
  const escaped = markup([scripted], ['CH'])
  assert.doesNotMatch(escaped, /<script>/)
  assert.match(escaped, /&lt;script&gt;/)
  const thirdCode = markup([syntheticReading('CH', {
    availability: 'unavailable', ruleText: null,
    missing: 'free_movement_stay_original_not_loaded_third_country_90_180_not_applied',
    sourceUrl: null, retrievedAt: null, regime: null,
  }, { partialCore: 0 })], ['CH'])
  assert.doesNotMatch(thirdCode, /third_country|Drittstaat/)
  const research = markup([syntheticReading('AT')], ['AT'], 'dev-harness', false)
  assert.match(research, /data-throughput-banner="research"/)
  assert.doesNotMatch(research, /data-throughput-banner="synthetic"/)
  assert.match(research, new RegExp(`Aktuelle Auskunft: ${THROUGHPUT_UNAVAILABLE}`))
})

test('a later passport wins the in-flight request and an abort drops the earlier result', async () => {
  let release = () => {}
  const gate = new Promise<void>((resolve) => { release = resolve })
  const load: V3VisitorLoad = async (input, signal) => {
    const passport = input.citizenshipCountryCodes[0]
    if (passport === 'CH') {
      await gate
      if (signal.aborted) return { daten: null, fehler: { meldung: 'abgebrochen', wiederholbar: true } }
    }
    if (passport !== 'CH' && passport !== 'DE' && passport !== 'AT') {
      return { daten: panelToVisitorView(input, projectThroughputReadings([], { surface: 'dev-harness', synthetic: true, passports: input.citizenshipCountryCodes })), fehler: null }
    }
    const panel = projectThroughputReadings([syntheticReading(passport)], {
      surface: 'dev-harness', synthetic: true, passports: input.citizenshipCountryCodes,
    })
    return { daten: panelToVisitorView(input, panel), fehler: null }
  }
  const states: V3VisitorUiState[] = []
  const controller = createV3VisitorController(load, (state) => states.push(state))
  const first = controller.submit({ destinationCountryCode: 'AT', citizenshipCountryCodes: ['CH'] })
  await new Promise((resolve) => setImmediate(resolve))
  await controller.submit({ destinationCountryCode: 'AT', citizenshipCountryCodes: ['DE'] })
  release()
  await first
  const ready = states.filter((state) => state.phase === 'ready')
  const last = ready.at(-1)
  assert.equal(last?.phase, 'ready')
  if (last?.phase !== 'ready') return
  const html = renderToStaticMarkup(React.createElement(ThroughputErgebnis, { view: last.view, surface: 'dev-harness' }))
  assert.match(html, new RegExp(QUOTE.DE))
  assert.doesNotMatch(html, new RegExp(QUOTE.CH))
  controller.dispose()
})

test('the active status file keeps every main line after the additive B prefix', () => {
  const text = readFileSync('docs/ACTIVE_WORK_STATUS.md')
  const marker = Buffer.from('# Jetnity – Active Work Status\n\n## 02.12.2026 — Official Truth Durchstich A')
  const at = text.lastIndexOf(marker)
  assert.ok(at > 0)
  const suffix = text.subarray(at)
  const pragma = Buffer.from(' // pragma: allowlist secret')
  assert.equal(suffix.toString('utf8').split(pragma.toString('utf8')).length - 1, 2)
  const stripped = Buffer.from(suffix.toString('utf8').replaceAll(pragma.toString('utf8'), ''))
  assert.equal(stripped.byteLength, 357714)
  assert.equal(createHash('sha256').update(stripped).digest('hex'), '38c881c605cc547d05c5776848b05c6d0fbf0b0f4f24236953fc8f2496c76879')
  const prefix = text.subarray(0, at).toString('utf8')
  assert.match(prefix, /Durchstich B an gemergten A-Stand gebunden/)
  assert.match(prefix, /Official Truth Durchstich B, Draft #1327/)
})

test('reviewed source bytes stay out of the public bundle path', () => {
  const bundleRoots = ['components/readiness/OfficialTruthThroughputB.tsx', 'app/(public)/einreise/page.tsx', 'lib/readiness/official-truth-throughput-b-ui/view.ts']
  for (const path of bundleRoots) {
    const source = readFileSync(path, 'utf8')
    assert.equal(source.includes('fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778'), false, path)
    assert.equal(source.includes(SYNTHETIC_REVIEWED_AT), false, path)
  }
})
