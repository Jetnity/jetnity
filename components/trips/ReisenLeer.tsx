import Link from 'next/link'

import { Leerzustand } from '@/components/ui/leerzustand'
import { Ortsmotiv } from '@/components/ui/Ortsmotiv'

/** «Meine Reisen» ohne Reise: ein Bild, ein Satz, ein nächster Schritt. Nur für eine bestätigt leere Antwort. */
export default function ReisenLeer({ children, ...daten }: { children: string } & { [key: `data-${string}`]: string | undefined }) {
  return (
    <Leerzustand
      {...daten}
      bild={
        <div data-motiv="1" className="relative h-44 overflow-hidden rounded-t-[1.6875rem] sm:h-64">
          <Ortsmotiv />
        </div>
      }
      titel="Wohin geht deine erste Reise?"
      aktion={
        <Link
          href="/planen"
          data-gast-fokus="weiter"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Reise planen
        </Link>
      }
    >
      {children}
    </Leerzustand>
  )
}
