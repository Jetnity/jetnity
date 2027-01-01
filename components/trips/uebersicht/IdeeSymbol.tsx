import { Landmark, Trees, Waves } from 'lucide-react'

import type { Reiseidee } from '@/lib/trips/reiseideen'

const SYMBOL = { Kultur: Landmark, Natur: Trees, Wasser: Waves } satisfies Record<Reiseidee['thema'], typeof Landmark>

/** Das Zeichen zum Thema einer Idee. Schmuck: Der Name der Idee steht immer daneben. */
export default function IdeeSymbol({ thema }: { thema: Reiseidee['thema'] }) {
  const Symbol = SYMBOL[thema]
  return <Symbol className="h-5 w-5" aria-hidden="true" />
}
