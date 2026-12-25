'use client'

// components/trips/GastCreateLink.tsx
//
// Generische Create-CTAs. Die Sitzung kommt aus derselben Cookie-Wahrheit wie
// Navbar und Footer. Liegengebliebener Guest-LocalStorage darf ein Konto nicht
// zur Gastreise umbiegen. Zielkarten nutzen diesen Link bewusst nicht.

import * as React from 'react'
import type { Route } from 'next'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import useSitzungsstand from '@/components/layout/useSitzungsstand'
import { genericCreateCtaFuerSitzung } from '@/lib/trips/create-entry'
import { GASTSPEICHER_AKTUALISIERT, SCHLUESSEL, gastspeicherLaden } from '@/lib/trips/gastspeicher'

type GastCreateLinkProps = {
  createHref?: string
  createLabel: string
  className?: string
  onClick?: () => void
  children?: React.ReactNode
  /** Der Link fehlt auf der Seite, zu der er führen würde. «Reise fortsetzen» in der offenen Reise täte nichts. */
  amZielVerbergen?: boolean
  /** Inhalt, wenn der Link stattdessen die bestehende Gastreise öffnet. Ohne Angabe steht dort nur das Wort. */
  fortsetzen?: React.ReactNode
}

export default function GastCreateLink({
  createHref = '/planen',
  createLabel,
  className,
  onClick,
  children,
  amZielVerbergen = false,
  fortsetzen,
}: GastCreateLinkProps) {
  const pathname = usePathname()
  const sitzung = useSitzungsstand()
  const [href, setHref] = React.useState(createHref)
  const [label, setLabel] = React.useState(createLabel)
  const [ersetzen, setErsetzen] = React.useState(false)

  const lebt = React.useRef(true)
  React.useEffect(() => {
    lebt.current = true
    return () => {
      lebt.current = false
    }
  }, [])

  React.useEffect(() => {
    const anwenden = () => {
      if (!lebt.current) return
      // `unbekannt` and `konto` never read guest storage. Invalid bytes
      // come back as `aktiv: null` and the generic create target stays.
      const aktiv = sitzung === 'gast' ? gastspeicherLaden().aktiv : null
      const ziel = genericCreateCtaFuerSitzung({
        createHref,
        createLabel,
        sitzung,
        aktiv,
      })
      setHref(ziel.href)
      setErsetzen(ziel.labelErsetzen)
      setLabel(ziel.label)
    }

    anwenden()
    if (sitzung !== 'gast') return

    const beiSpeicher = (event: StorageEvent) => {
      if (event.key !== null && event.key !== SCHLUESSEL.aktiv) return
      anwenden()
    }

    window.addEventListener(GASTSPEICHER_AKTUALISIERT, anwenden)
    window.addEventListener('storage', beiSpeicher)
    return () => {
      window.removeEventListener(GASTSPEICHER_AKTUALISIERT, anwenden)
      window.removeEventListener('storage', beiSpeicher)
    }
  }, [createHref, createLabel, sitzung])

  if (amZielVerbergen && href === pathname) return null

  return (
    <Link href={href as Route} className={className} onClick={onClick}>
      {ersetzen ? (fortsetzen ?? label) : (children ?? label)}
    </Link>
  )
}
