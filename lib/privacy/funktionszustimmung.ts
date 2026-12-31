'use client'

import { useLayoutEffect, useState } from 'react'

/**
 * PO 30.12.2026 — scoped to one visible map or weather surface.
 * The abort signal invalidates work immediately, including async continuations.
 * No grant can be reconstructed from the CMP, browser storage or a URL.
 */
export function useFunktionszustimmung(bereich: string | null) {
  const [wahl, setWahl] = useState<{ bereich: string; controller: AbortController } | null>(null)
  if (wahl && wahl.bereich !== bereich) setWahl(null)
  const controller = wahl?.bereich === bereich ? wahl.controller : null

  useLayoutEffect(() => {
    if (!controller) return
    const beenden = () => {
      controller.abort()
      setWahl(null)
    }
    window.addEventListener('pagehide', beenden)
    return () => {
      window.removeEventListener('pagehide', beenden)
      controller.abort()
    }
  }, [controller])

  return {
    signal: controller?.signal ?? null,
    zustimmen() {
      if (bereich && !controller) setWahl({ bereich, controller: new AbortController() })
    },
    widerrufen() {
      controller?.abort()
      setWahl(null)
    },
  }
}
