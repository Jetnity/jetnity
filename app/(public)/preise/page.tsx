import type { Metadata } from 'next'
import Preiskarten from '@/components/abo/Preiskarten'
import { preisAnzeige } from '@/lib/jetnity-pro/angebot-server'
import { NICHT_INDEXIEREN } from '@/lib/seo/index-grenze'

export const metadata: Metadata = {
  title: 'Preise',
  description: 'Vergleiche die kostenlose Reiseplanung mit Jetnity Pro.',
  robots: NICHT_INDEXIEREN,
}

export default function Preise() {
  return <Preiskarten angebot={preisAnzeige()} />
}
