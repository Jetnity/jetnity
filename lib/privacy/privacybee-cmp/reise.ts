'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { BANNERZWECK_BELEGT } from './bannerbeleg'
import { consentApi, subscribeBannerSignals } from './bootstrap'
import { zweckErfuellt } from './dienste'
import { readCmpApi } from './schnappschuss'

type ReiseDienst = 'googleMaps' | 'openWeather'

/** Only these two independently gated trip surfaces may consume this result. */
export function reiseDienstErlaubt(dienst: ReiseDienst): boolean {
  try {
    if (dienst !== 'googleMaps' && dienst !== 'openWeather') return false
    const read = readCmpApi(consentApi())
    return BANNERZWECK_BELEGT[dienst] && zweckErfuellt(dienst, read)
  } catch {
    return false
  }
}

const denied = () => 0

// A revocation and a fresh opt-in can arrive within a single React batch.
// Invalidate the previous frame/request even then. The generation never
// authorises anything by itself: each snapshot reads the current API.
function beobachte(dienst: ReiseDienst, aktiv: boolean, expiresAt: number | null) {
  let generation = 1
  const snapshot = () => aktiv && (expiresAt === null || expiresAt > Date.now())
    && reiseDienstErlaubt(dienst) ? generation : 0
  const subscribe = (notify: () => void) => {
    if (!aktiv) return () => {}
    return subscribeBannerSignals(() => {
      if (!snapshot()) generation++
      notify()
    })
  }
  return { snapshot, subscribe }
}

export function useReiseDienst(dienst: ReiseDienst, aktiv: boolean, expiresAt: number | null = null) {
  const store = useMemo(() => beobachte(dienst, aktiv, expiresAt), [dienst, aktiv, expiresAt])
  return useSyncExternalStore(store.subscribe, store.snapshot, denied)
}
