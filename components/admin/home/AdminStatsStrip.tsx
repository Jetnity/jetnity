// components/admin/home/AdminStatsStrip.tsx
//
// Audit #438 / finding 6.3: Die Übersicht zeigte Gesamtumsatz, Bestellungen,
// Refunds, Payouts und „Bestellungen je Reise“ aus admin_payments_summary_30d.
// Jetnity hat keinen Payment-/Booking-Provider, der diese Zahlen füllt. Die
// RPC liest Legacy-Tabellen und setzt payouts_cents fest auf 0. Eine CHF-Zahl
// oder eine Conversion-Rate daraus wäre erfundene Revenue-Wahrheit.
//
// Die Übersicht zeigt deshalb nur Reise- und Kontenaggregate aus
// public.admin_reisen_kennzahlen() – einer Funktion, die ausschliesslich
// Aggregate liefert. Eine Abfrage auf public.trips würde RLS leerfiltern und
// aus „nicht berechtigt“ wieder ein „nichts vorhanden“ machen (ADR-0041).
//
// Ohne die Fähigkeit betrieb-lesen liefert die Funktion keine Zeile. Das bleibt
// ein Strich, keine Null (ADR-0040). Umsatz und Conversion bleiben unbelegt,
// nicht null.

import { createServerComponentClient } from '@/lib/supabase/server'
import type { Database } from '@/types/supabase'
import { Fehlerflaeche } from '@/components/admin/Ladezustand'
import { ausProblem, type Fehler } from '@/lib/admin/ladezustand'
import { ADMIN_EHRLICHE_TEXTE } from '@/lib/admin/ehrliche-zustaende'
import { parseTravelMetrics, type TravelMetrics } from '@/lib/admin/analytics/report'
import type { OperationalValue } from '@/lib/admin/operational-value'
import { problemAus } from '@/lib/api/datenbank-lesen'
import AdminEvidenceDetails from './AdminEvidenceDetails'
import { OperationalTiles } from './OperationalTile'

const KACHEL_LABELS = ['Reisen (30T)', 'Konten mit Reise (30T)'] as const

export default async function AdminStatsStrip() {
  const supabase = await createServerComponentClient<Database>()
  const reisen = await supabase.rpc('admin_reisen_kennzahlen')

  let fehler: Fehler | null = reisen.error ? ausProblem(problemAus(reisen, reisen.error)) : null
  let kennzahlen: TravelMetrics | null = null

  // Ein fehlendes oder unbrauchbares Feld ist keine Null. Dieselbe strenge
  // Lesart gilt in der Reiseauswertung.
  if (!fehler) {
    try {
      kennzahlen = parseTravelMetrics(reisen.data)
    } catch {
      fehler = { meldung: 'Die gelieferten Betriebszahlen sind unvollständig oder ungültig.', wiederholbar: false }
    }
  }

  // Ohne die Fähigkeit betrieb-lesen liefert die Funktion keine Zeile, und das
  // ist eine Ablehnung. Eine Null wäre die Behauptung, es habe in dreissig
  // Tagen niemand eine Reise angelegt.
  const items: OperationalValue[] = kennzahlen
    ? [
        { label: 'Reisen (30T)', value: String(kennzahlen.last30Days), state: 'measured', hint: 'Angelegte Reisen in den letzten 30 Tagen' },
        { label: 'Konten mit Reise (30T)', value: String(kennzahlen.accountsWithTrip30Days), state: 'measured', hint: 'Konten, die in dieser Zeit eine Reise angelegt haben' },
      ]
    : KACHEL_LABELS.map((label) => ({
        label,
        value: '–',
        state: 'unavailable',
        hint: fehler ? 'Abfrage ohne brauchbares Ergebnis' : 'Keine Auskunft für diese Sitzung',
      }))

  return (
    <div>
      <div className="mb-3">
        <h3 className="text-sm font-medium">Reiseaktivität · 30 Tage</h3>
      </div>

      {/* Ohne `onWiederholen`: Eine Server-Komponente kann keine Funktion an den
          Browser geben. Zum erneuten Laden dient das Neuladen der Seite. */}
      {fehler && <Fehlerflaeche fehler={fehler} className="mb-4" />}

      {!fehler && !kennzahlen && (
        <p className="mb-4 rounded-xl border border-border bg-background p-4 text-sm text-muted-foreground">
          Für diese Sitzung liefert die Datenbank keine Betriebszahlen. Nötig ist die Fähigkeit
          „betrieb-lesen“ über eine hinterlegte Rolle.
        </p>
      )}

      <OperationalTiles items={items} />
      <div className="mt-3">
        <AdminEvidenceDetails label="Datenqualität & Nachweis · Reisen">
          <p>{ADMIN_EHRLICHE_TEXTE.kennzahlenHinweis}</p>
          <p>{ADMIN_EHRLICHE_TEXTE.umsatzConversionHinweis}</p>
        </AdminEvidenceDetails>
      </div>
    </div>
  )
}
