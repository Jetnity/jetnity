// Loopback-Antworten fuer den isolierten Pruefstand. Keine Next-Route.
import type { Ladung } from '@/lib/admin/ladezustand'
import { projectThroughputReadings } from '@/lib/readiness/official-truth-throughput-b-ui/project'
import { closedThroughputPanel, panelToVisitorView, type ThroughputVisitorView } from '@/lib/readiness/official-truth-throughput-b-ui/view'
import { syntheticReading } from './fixtures'

const CODES = new Set(['CH', 'DE', 'AT', 'FR'])

function passportsOf(input: unknown): string[] | null {
  if (!input || typeof input !== 'object') return null
  const row = input as { destinationCountryCode?: unknown, citizenshipCountryCodes?: unknown }
  if (row.destinationCountryCode !== 'AT' || !Array.isArray(row.citizenshipCountryCodes)) return null
  if (row.citizenshipCountryCodes.some((code) => typeof code !== 'string' || !CODES.has(code))) return null
  return row.citizenshipCountryCodes as string[]
}

export async function harnessQuery(body: unknown, signal: AbortSignal): Promise<Ladung<ThroughputVisitorView>> {
  const row = body && typeof body === 'object' ? body as { scenario?: unknown, input?: unknown } : {}
  const passports = passportsOf(row.input)
  const input = { destinationCountryCode: 'AT' as const, citizenshipCountryCodes: passports ?? ['CH'] }
  if (!passports || typeof row.scenario !== 'string') {
    return { daten: null, fehler: { meldung: 'Die Testauswahl ist ungueltig.', wiederholbar: true } }
  }
  if (row.scenario === 'transport-error') return { daten: null, fehler: { meldung: 'Die Auskunft konnte nicht geladen werden.', wiederholbar: true } }
  if (row.scenario === 'off') return { daten: panelToVisitorView(input, closedThroughputPanel(passports)), fehler: null }
  if (row.scenario === 'race' && passports[0] === 'CH') {
    await new Promise((resolve) => setTimeout(resolve, 400))
    if (signal.aborted) return { daten: null, fehler: { meldung: 'abgebrochen', wiederholbar: true } }
  }
  const readings = readingsFor(row.scenario, passports)
  const panel = projectThroughputReadings(readings, { surface: row.scenario === 'off' ? 'public' : 'dev-harness', synthetic: true, passports })
  return { daten: panelToVisitorView(input, panel), fehler: null }
}

function readingsFor(scenario: string, passports: readonly string[]): unknown[] {
  if (scenario === 'ch' || (scenario === 'race' && passports[0] === 'CH')) return [syntheticReading('CH')]
  if (scenario === 'de' || (scenario === 'race' && passports[0] === 'DE')) return [syntheticReading('DE')]
  if (scenario === 'at') return [syntheticReading('AT')]
  if (scenario === 'both') return [syntheticReading('CH'), syntheticReading('DE')]
  if (scenario === 'expired') return [syntheticReading('CH', {
    availability: 'unavailable', ruleText: null, missing: 'historical_expired', sourceUrl: null, retrievedAt: null, regime: null,
  }, { partialCore: 0 })]
  if (scenario === 'contradict') return [syntheticReading('DE'), syntheticReading('DE')]
  if (scenario === 'bad-url') return [syntheticReading('DE', {
    availability: 'available_research', ruleText: 'Synthetischer Forschungsbeleg Deutschland ohne Rechtswirkung.', missing: null,
    sourceUrl: 'https://example.com/visa', retrievedAt: '2026-11-16T19:45:39.000Z', regime: 'eu_free_movement',
  })]
  if (scenario === 'null-regime') return [syntheticReading('AT', {
    availability: 'available_research', ruleText: 'Synthetischer Forschungsbeleg Eigenstaat ohne Rechtswirkung.', missing: null,
    sourceUrl: 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/visumpflichtige_laender/start.html',
    retrievedAt: '2026-11-16T19:45:39.000Z', regime: null,
  })]
  return []
}

const harnessServer = { harnessQuery }
export default harnessServer
