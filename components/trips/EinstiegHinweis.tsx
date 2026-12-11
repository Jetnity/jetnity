'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'

export default function EinstiegHinweis({ titel, children }: { titel: string; children: React.ReactNode }) {
  const router = useRouter()
  const [prueft, aktualisieren] = useTransition()
  return (
    <section className="min-w-0 rounded-3xl border border-[var(--workspace-edge)] bg-[var(--workspace-panel)] p-5 text-[color:var(--workspace-ink)] [overflow-wrap:anywhere] sm:p-6">
      <h2 className="text-xl font-semibold">{titel}</h2>
      <p className="mt-2 max-w-prose leading-relaxed">{children}</p>
      <button type="button" aria-disabled={prueft} onClick={() => {
        if (prueft) return
        aktualisieren(() => router.refresh())
      }}
        className="mt-4 inline-flex min-h-[max(44px,2.75rem)] min-w-[max(44px,2.75rem)] max-w-full items-center justify-center break-normal rounded-full border border-current px-[min(0.75rem,12px)] py-2 text-center font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current sm:px-5">
        {prueft ? 'Wird geprüft …' : 'Erneut prüfen'}
      </button>
    </section>
  )
}
