import { ohneServerfreigabe } from '@/lib/privacy/privacybee-cmp/dienste'
import { providerOpsRateKennungAus } from '@/lib/provider-ops'
import { unsplashVerwendungMelden } from '@/lib/travel-images/unsplash'

// «Download»-Meldung für ein Unsplash-Foto, das der Browser tatsächlich dargestellt hat.
//
// Die API-Richtlinien von Unsplash verlangen eine Meldung, wenn eine Anwendung ein Foto verwendet (nicht schon bei der
// Suche). Jetnity meldet deshalb erst, wenn das Bild im Browser geladen und sichtbar ist, einmal je Foto und Sitzung.
// Der Browser schickt nur die signierte Meldekennung aus der Fotoantwort, nie eine Adresse. Der Server prüft Signatur und
// Frist, baut die Adresse selbst, zählt den Aufruf im gemeinsamen Stundenbudget und wartet auf den Anbieter (kein
// Hintergrundauftrag). Ohne Zugang (Production, kein Schlüssel, kein gemeinsames Budget) geschieht nichts.
//
// Schutz (AGENTS.md §15): öffentlich wie `GET /api/travel-images`, weil auch Gäste Fotos sehen; ohne Konto, ohne Cookies, ohne
// Dienstrolle. Eingabe streng geprüft (nur JSON, höchstens 2 KB, genau ein Feld), Begrenzung je Client, Missbrauchskosten
// durch die Signatur und das Stundenbudget gedeckt, keine sensiblen Daten in der Antwort, kein Protokoll von Eingaben.

const MAX_BYTES = 2048
const KEIN_CACHE = { 'Cache-Control': 'no-store' } as const

function antwort(inhalt: { status: string }, status = 200): Response {
  return Response.json(inhalt, { status, headers: KEIN_CACHE })
}

export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return antwort({ status: 'ungueltig' }, 415)

  let roh: string
  try {
    roh = await request.text()
  } catch {
    return antwort({ status: 'ungueltig' }, 400)
  }
  if (roh.length === 0 || roh.length > MAX_BYTES) return antwort({ status: 'ungueltig' }, roh.length > MAX_BYTES ? 413 : 400)

  let inhalt: unknown
  try {
    inhalt = JSON.parse(roh)
  } catch {
    return antwort({ status: 'ungueltig' }, 400)
  }
  const felder = inhalt && typeof inhalt === 'object' && !Array.isArray(inhalt) ? Object.keys(inhalt) : []
  const meldung = felder.length === 1 && felder[0] === 'meldung' ? (inhalt as { meldung: unknown }).meldung : undefined
  if (typeof meldung !== 'string') return antwort({ status: 'ungueltig' }, 400)

  if (ohneServerfreigabe('unsplash')) return antwort({ status: 'aus' }, 200)
  const ergebnis = await unsplashVerwendungMelden(meldung, { client: providerOpsRateKennungAus(request.headers) })
  return antwort({ status: ergebnis }, ergebnis === 'ungueltig' ? 400 : 200)
}
