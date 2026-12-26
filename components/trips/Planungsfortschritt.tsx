/**
 * Was jemand sieht, während ein Vorschlag entsteht. Der Browser kennt den Stand auf dem Server nicht:
 * Es gibt deshalb keine Schritte und keine Prozente, nur dass es läuft und wie lange es meist dauert
 * (gemessen bis 90 Sekunden, `MODELL_GRENZEN` in lib/modell/konfiguration.ts).
 */
export default function Planungsfortschritt() {
  return (
    <div role="status" aria-busy="true" className="flex items-start gap-3 rounded-control bg-muted px-4 py-3 text-sm leading-6">
      <span aria-hidden="true" className="mt-[0.4375rem] h-2.5 w-2.5 shrink-0 rounded-full bg-primary motion-safe:animate-pulse" />
      <p className="min-w-0 text-muted-foreground">
        <span className="block font-medium text-foreground">Dein Vorschlag entsteht</span>
        Das dauert meist weniger als zwei Minuten. Lass die Seite so lange offen.
      </p>
    </div>
  )
}
