import Link from 'next/link'
import { CloudOff } from 'lucide-react'

import { cn } from '@/lib/utils'

const LINK = 'font-semibold text-foreground underline underline-offset-2'

/** Wo eine Reise ohne Konto liegt und wie sie auf andere Geräte kommt. Steht je Ansicht genau einmal. */
export default function GeraeteHinweis({ className }: { className?: string }) {
  return (
    <p data-gast-hinweis className={cn('flex items-start gap-2 text-meta text-muted-foreground', className)}>
      <CloudOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        Deine Reise liegt nur auf diesem Gerät. <Link href="/register" className={LINK}>Konto erstellen</Link> oder{' '}
        <Link href="/login" className={LINK}>anmelden</Link>, dann ist sie auf allen Geräten da.
      </span>
    </p>
  )
}
