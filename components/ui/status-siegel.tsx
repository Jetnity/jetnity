import { Check, Circle, CircleDashed, HelpCircle } from 'lucide-react'

import { cn } from '@/lib/utils'

/**
 * Statussiegel fuer Reiseteile (DESIGN_SYSTEM.md 6.4).
 *
 * Der Zustand steht immer als Wort im Siegel; das Symbol unterscheidet ihn
 * zusaetzlich, Farbe allein nie. Nur „gebucht“ traegt eine Statusfarbe, alles
 * andere bleibt ruhig, damit eine Liste nicht aus lauter Warnungen besteht.
 *
 * - `gebucht`: von dir als gebucht markiert
 * - `gewaehlt`: im Plan, noch nicht gebucht
 * - `offen`: noch nichts gewaehlt
 * - `hinweis`: nicht vollstaendig bestimmbar oder anders abgedeckt
 */
export type StatusSiegelTon = 'gebucht' | 'gewaehlt' | 'offen' | 'hinweis'

const TON: Record<StatusSiegelTon, string> = {
  gebucht: 'border-transparent bg-status-ok-soft text-status-ok',
  gewaehlt: 'border-transparent bg-muted text-muted-foreground',
  offen: 'border-border bg-card text-foreground',
  hinweis: 'border-transparent bg-muted text-muted-foreground',
}

const SYMBOL = {
  gebucht: Check,
  gewaehlt: CircleDashed,
  offen: Circle,
  hinweis: HelpCircle,
} as const

export function StatusSiegel({
  ton,
  children,
  className,
}: {
  ton: StatusSiegelTon
  children: string
  className?: string
}) {
  const Symbol = SYMBOL[ton]
  return (
    <span
      data-status-siegel={ton}
      className={cn(
        'inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-full border px-2.5 text-meta font-semibold [overflow-wrap:anywhere]',
        TON[ton],
        className,
      )}
    >
      <Symbol className="h-3.5 w-3.5 shrink-0" strokeWidth={ton === 'gebucht' ? 3 : 2} aria-hidden="true" />
      {children}
    </span>
  )
}
