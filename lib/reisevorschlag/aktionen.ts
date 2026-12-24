// lib/reisevorschlag/aktionen.ts
//
// Die beiden Vorgänge, die der Browser auslösen darf.
//
//   · `vorschlagErzeugen()` – kostet Geld, speichert nichts.
//   · `vorschlagUebernehmen()` – speichert, kostet nichts.
//
// Die Trennung ist die Anforderung: Ohne ausdrückliche Freigabe entsteht keine
// Reise. Ein Vorschlag ist ein Vorschlag, solange niemand „Übernehmen“ gedrückt
// hat, und er liegt bis dahin im Browser – nicht in der Datenbank, nicht im
// Gastspeicher, nicht in einem Zwischentisch.
//
// Beide sind Server Actions und damit öffentliche HTTP-Endpunkte. Kein Layout
// und keine Middleware schützt sie; jede prüft selbst, was sie prüfen muss:
//
//   · `vorschlagErzeugen()` ist bewusst auch ohne Konto erreichbar – ein Gast
//     darf Jetnity benutzen (ADR-0042). Statt Anmeldung schützt ihn die
//     Kostenschranke in der Datenbank, mit einem eigenen, kleineren
//     Tageskontingent für Gäste (ADR-0052).
//   · `vorschlagUebernehmen()` schreibt in ein Konto und verlangt deshalb eines.
//     Der Gastweg schreibt nicht hier, sondern im Browser
//     (`gastreiseAblegen()`); dort gibt es keinen Server, der etwas prüfen
//     könnte, und deshalb auch nichts, was ein Gast serverseitig anrichten kann.
//
// Diese Datei ist die einzige Stelle mit echten Verbindungen. Der Ablauf selbst
// steht in `lib/reisevorschlag/erzeugen.ts` und ist dort ohne Verbindung
// prüfbar.

'use server'

import { kontingentBeanspruchen, nutzungAbschliessen } from '@/lib/modell/kontingent'
import { modellAufrufen } from '@/lib/modell/aufruf'
import { modellZustand } from '@/lib/modell/konfiguration'
import { reisevorschlagErzeugen, type Vorschlagsergebnis } from '@/lib/reisevorschlag/erzeugen'
import { modellFuerReisevorschlag } from '@/lib/reisevorschlag/routing'
import { hinweiseAusTexten } from '@/lib/places/kanon'
import { kanonischeOrteLesen } from '@/lib/places/lesen'
import { vorschlagAlsNutzlast } from '@/lib/reisevorschlag/abbildung'
import { reisevorschlagSchema, uebernahmeSchema } from '@/lib/reisevorschlag/schema'
import { reiseAusNutzlastAnlegen, type Aktionsergebnis } from '@/lib/trips/anlegen'
import { ersteMeldung } from '@/lib/trips/schema'

/** Heute in UTC. Reicht für „nächsten Sommer“ und braucht keine Zeitzone des Browsers. */
function heute(): string {
  return new Date().toISOString().slice(0, 10)
}

/**
 * Erzeugt einen Reisevorschlag aus einer freien Beschreibung.
 *
 * Speichert nichts. Die Rückgabe geht in die Vorschau, und dort entscheidet der
 * Mensch.
 */
export async function vorschlagErzeugen(freitext: unknown): Promise<Vorschlagsergebnis> {
  const zustand = modellZustand()
  const text = typeof freitext === 'string' ? freitext : ''
  const modell = zustand.aktiv
    ? modellFuerReisevorschlag(text, process.env.JETNITY_MODELL_NAME)
    : null

  return reisevorschlagErzeugen(freitext, {
    zustand: zustand.aktiv && modell ? { ...zustand, modell } : zustand,
    // Das geroutete Modell kommt als Argument: Ein Sol-Fallback und eine
    // Korrektur buchen ihr eigenes Kontingent, nicht still das erste Modell.
    beanspruchen: (gewaehlt) =>
      zustand.aktiv
        ? kontingentBeanspruchen('reisevorschlag', gewaehlt, [text.trim()])
        : Promise.resolve({ ok: false as const, meldung: 'Die intelligente Planung ist abgeschaltet.' }),
    abschliessen: nutzungAbschliessen,
    aufrufen: modellAufrufen,
    heute: heute(),
  })
}

/**
 * Übernimmt einen freigegebenen Vorschlag in das Konto des Aufrufers.
 *
 * Der Vorschlag kommt aus dem Browser zurück und wird deshalb vollständig neu
 * geprüft – mit demselben Schema wie die Modellantwort. Was zwischenzeitlich im
 * Browser daran geändert wurde, ändert nichts an den Grenzen: Ein Vorschlag mit
 * 400 Tagen, einem Preis im Titel oder einer fremden Kennung kommt hier nicht
 * durch.
 *
 * Idempotent über `clientRef`: Derselbe Aufruf ergibt dieselbe Reise, weil
 * `public.reise_anlegen()` über `unique (user_id, client_ref)` geht. Doppelklick
 * und Retry sind damit ein Vorgang. Ein Reload während einer nicht übernommenen
 * Vorschau verwirft den Vorschlag bewusst – er lebt nur im Komponentenzustand
 * (ADR-0050). Eine zweite Persistenz für Modellreisen entsteht nicht.
 */
export async function vorschlagUebernehmen(eingabe: unknown): Promise<Aktionsergebnis<string>> {
  const geprueft = uebernahmeSchema.safeParse(eingabe)
  if (!geprueft.success) return { ok: false, meldung: ersteMeldung(geprueft.error) }

  const vorschlag = geprueft.data.vorschlag
  const orte = await kanonischeOrteLesen(
    hinweiseAusTexten({
      origin: vorschlag.abreiseort,
      stages: vorschlag.etappen.map((etappe) => ({
        name: etappe.name,
        countryCode: etappe.laendercode,
      })),
    }),
  )

  if (!orte.ok) return orte
  return reiseAusNutzlastAnlegen(vorschlagAlsNutzlast(vorschlag, geprueft.data.clientRef, orte.orte))
}

/** Löst Modellorte gegen public.places auf. Derselbe Stand für Konto und Gast. */
export async function vorschlagOrteAufloesen(eingabe: unknown) {
  const geprueft = reisevorschlagSchema.safeParse(eingabe)
  if (!geprueft.success) {
    return { ok: false as const, meldung: 'Dieser Vorschlag ist nicht mehr gültig.' }
  }
  return kanonischeOrteLesen(
    hinweiseAusTexten({
      origin: geprueft.data.abreiseort,
      stages: geprueft.data.etappen.map((etappe) => ({
        name: etappe.name,
        countryCode: etappe.laendercode,
      })),
    }),
  )
}
