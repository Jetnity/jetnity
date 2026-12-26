'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'

export default function EinstiegHinweis({ titel, children }: { titel: string; children: React.ReactNode }) {
  const router = useRouter()
  const [prueft, aktualisieren] = useTransition()
  return (
    <section className="flex min-w-0 flex-col items-start gap-4 rounded-card border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="min-w-0">
        <h2 className="text-subtitle text-foreground">{titel}</h2>
        <p className="mt-1 max-w-prose text-body text-muted-foreground">{children}</p>
      </div>
      <button
        type="button"
        aria-disabled={prueft}
        onClick={() => {
          if (prueft) return
          aktualisieren(() => router.refresh())
        }}
        className="inline-flex min-h-11 max-w-full shrink-0 items-center justify-center rounded-full border border-input bg-card px-5 text-sm font-semibold text-foreground hover:bg-muted"
      >
        {prueft ? 'Wird geprüft …' : 'Erneut prüfen'}
      </button>
    </section>
  )
}
