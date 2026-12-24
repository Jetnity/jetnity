'use client'

import ZweiFaktorSchritt from '@/components/auth/ZweiFaktorSchritt'

/** Volle Navigation: Der Router-Cache kann noch Umleitungen aus der AAL1-Zeit enthalten. */
export default function ZweiFaktorClient({ ziel }: { ziel: string }) {
  return (
    <ZweiFaktorSchritt
      abgemeldetHref={`/login?next=${encodeURIComponent(ziel)}`}
      onFertig={() => window.location.assign(ziel)}
    />
  )
}
