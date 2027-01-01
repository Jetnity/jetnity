// Isolierte Serverlogik. Keine Route, Server Action, Schlüssel oder Netzimplementierung.
import 'server-only'
import { z } from 'zod'
import { preisliste, type Intervall, type Preisliste } from '@/lib/jetnity-pro/angebot-server'
import { checkoutAbsichtPruefen, checkoutBrowserSchema, portalAbsichtPruefen } from '@/lib/abo/stripe/checkout'
import { integrationLokalVerarbeiten, type IntegrationsPorts, type IntegrationsAusgang } from '@/lib/abo/stripe/integration/verarbeitung'

type Benutzer = { id: string; is_anonymous?: boolean }
type Sitzung = () => Promise<Benutzer | null>
type Kundenstand = { konto: string; kunde: string | null; belegt: boolean }
export type Zuordnung = {
  lesen(konto: string): Promise<Kundenstand | null>
  binden(konto: string, kunde: string, abo: string): Promise<void>
}

export type Auftrag = {
  konto: string
  kunde: string | null
  tarif: 'jetnity-pro'
  intervall: Intervall
  preis: Preisliste[Intervall]
  erfolg: string
  abbruch: string
}
type Portal = { kunde: string; ziel: 'verwalten' | 'rechnungen'; rueckkehr: string }
export type Anbieter = {
  checkout(auftrag: Auftrag): Promise<{ url: string; vorgang: string }>
  bestaetigung(vorgang: string): Promise<unknown>
  portal(auftrag: Portal): Promise<string>
}

const auswahl = checkoutBrowserSchema.extend({ intervall: z.enum(['monat', 'jahr']) }).strict()
const ziel = z.object({ ziel: z.enum(['verwalten', 'rechnungen']) }).strict()
const abgeschlossen = z.object({
  vorgang: z.string(), konto: z.string().uuid(), kunde: z.string().regex(/^cus_[a-zA-Z0-9_]+$/),
  abo: z.string().regex(/^sub_[a-zA-Z0-9_]+$/), preisKennung: z.string(), intervall: z.enum(['monat', 'jahr']),
  status: z.literal('complete'),
}).strict()

// Testziel beider Richtungen ist fest. Weder Host-Header noch Browser liefern URLs.
const basis = 'https://jetnity.invalid'
const link = (pfad: string) => new URL(pfad, basis).href
function weiterleitung(url: string, art: 'portal' | 'checkout') {
  if (!new RegExp('^https://anbieter[.]invalid/' + art + '/[a-zA-Z0-9_-]+$').test(url)) return null
  return { url }
}

async function identitaet(sitzung: Sitzung) {
  const user = await sitzung()
  return user?.is_anonymous === false ? { konto: user.id } : null
}

export function abrechnung(sitzung: Sitzung, zuordnung: Zuordnung, anbieter: Anbieter, katalog: unknown) {
  const liste = preisliste.safeParse(katalog)
  return {
    async checkout(browser: unknown) {
      try {
        const wahl = auswahl.safeParse(browser)
        if (!wahl.success || !liste.success) return null
        const { intervall, ...tarif } = wahl.data
        const absicht = checkoutAbsichtPruefen({ browser: tarif, identitaet: await identitaet(sitzung) })
        if (!absicht.ok) return null
        const stand = await zuordnung.lesen(absicht.konto)
        if (!stand || stand.konto !== absicht.konto || stand.belegt) return null
        const preis = liste.data[intervall]
        const { url, vorgang } = await anbieter.checkout({
          konto: absicht.konto, kunde: stand.kunde, tarif: absicht.tarif.tarif, intervall,
          preis: { ...preis }, erfolg: link(absicht.erfolgPfad), abbruch: link(absicht.abbruchPfad),
        })
        const antwort = weiterleitung(url, 'checkout')
        if (!antwort || !vorgang) return null
        // Nur die URL geht an den Browser. Die serverseitige Bestätigung ist von
        // der Rückkehr getrennt und setzt ausschliesslich die geprüfte Bindung.
        return {
          antwort,
          async bestaetigen() {
            try {
              const gelesen = abgeschlossen.safeParse(await anbieter.bestaetigung(vorgang))
              if (!gelesen.success) return false
              const b = gelesen.data
              if (b.vorgang !== vorgang || b.konto !== absicht.konto ||
                  (stand.kunde !== null && b.kunde !== stand.kunde) ||
                  b.preisKennung !== preis.preisKennung || b.intervall !== intervall) return false
              await zuordnung.binden(absicht.konto, b.kunde, b.abo)
              return true
            } catch {
              // Eine Wiederholung derselben bestätigten Bindung ist idempotent.
              return false
            }
          },
        }
      } catch {
        return null
      }
    },
    async portal(browser: unknown) {
      try {
        const wahl = ziel.safeParse(browser)
        if (!wahl.success) return null
        const { ziel: bereich, ...rest } = wahl.data
        const absicht = portalAbsichtPruefen({ browser: rest, identitaet: await identitaet(sitzung) })
        if (!absicht.ok) return null
        const stand = await zuordnung.lesen(absicht.konto)
        if (!stand?.kunde || stand.konto !== absicht.konto) return null
        return weiterleitung(await anbieter.portal({
          kunde: stand.kunde, ziel: bereich, rueckkehr: link(absicht.rueckkehrPfad),
        }), 'portal')
      } catch {
        return null
      }
    },
  }
}

// Nur abgeschlossene, bereinigte Fehlerklassen, auch bei ungültigen Signaturen.
export function ereigniseingang(ports: IntegrationsPorts, geheimnis: string) {
  const zaehler = new Map<string, number>()
  return {
    fehler: () => Array.from(zaehler, ([grund, anzahl]) => ({ grund, anzahl })),
    async empfangen(rohkoerper: string, signaturKopf?: string): Promise<IntegrationsAusgang> {
      const ergebnis = await integrationLokalVerarbeiten({
        rohkoerper, signaturKopf, geheimnis, jetztMs: Date.now(), ports,
      })
      const grund = !ergebnis.ok ? ergebnis.grund
        : ergebnis.ausgang === 'VERARBEITET' && ergebnis.uebernahme === 'WIDERSPRUCH' ? 'WIDERSPRUCH' : null
      if (grund) zaehler.set(grund, (zaehler.get(grund) ?? 0) + 1)
      return ergebnis
    },
  }
}
