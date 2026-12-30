import { ArrowUpRight } from 'lucide-react'
import { datumText, partnerlink, type Abschnitt } from '@/lib/providers/omio/katalog'
import { ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'
import { personenText } from '../suchleiste/Suchpopover'

export default function OmioSuche({ abschnitt, personen }: { abschnitt: Abschnitt; personen: number }) {
  const link = partnerlink(abschnitt.von, abschnitt.nach, abschnitt.datum, personen)
  if (!link) return <p className="mt-3 text-body text-foreground">Prüfe Strecke, Reisetag und Reisendenzahl für die Suche bei Omio.</p>
  return (
    <div className="mt-3 flex min-w-0 flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 flex-1 basis-64 text-body text-foreground">
        Gib bei Omio die Strecke, {link.datum ? datumText(link.datum) : 'das Datum'} und {personenText(link.personen)} neu ein. Wähle dort Verkehrsmittel und {link.waehrung}.
      </p>
      <a className={ORGANISIEREN_SEKUNDAER_KLASSE + ' ov-offerlink max-w-full'} href={link.href} rel="noopener noreferrer" target="_blank">
        Bei Omio suchen <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">, neuer Tab</span>
      </a>
    </div>
  )
}
