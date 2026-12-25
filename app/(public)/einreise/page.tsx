import type { Metadata } from 'next'
import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import OfficialTruthChDe from '@/components/readiness/OfficialTruthChDe'
import { kanonischeUrl } from '@/lib/seo/oeffentlicher-origin'
import { selectedAtVisitorPresentationPreview } from '@/lib/readiness/official-truth-at-method-v1/at-visitor-preview-selection'
import { selectedAtVisitorProductionPresentation } from '@/lib/readiness/official-truth-at-method-v1/at-visitor-release-server'

export const metadata: Metadata = {
  title: 'Einreise und Visum prüfen',
  description: 'Zielland und Pass wählen. Bestätigte amtliche Angaben erscheinen auf derselben Seite. Ohne bestätigte Auskunft bleibt der Status offen.',
  alternates: { canonical: kanonischeUrl('/einreise') },
}

/** Bei grosser Schrift auf dem Telefon ragt das Formular sonst über den Rand: Spalten und Feldtitel dürfen schrumpfen. */
const SCHRUMPFT = '[&_.grid>*]:min-w-0 [&_legend]:[overflow-wrap:anywhere]'

export default function EinreisePage() {
  return <main className={`${SEITENBREITE} ${SCHRUMPFT} pb-16 pt-8 text-foreground sm:pb-24 sm:pt-12`}>
    <OfficialTruthChDe atVisitorPreview={selectedAtVisitorPresentationPreview()} atApprovedCopy={selectedAtVisitorProductionPresentation()} />
  </main>
}
