'use client'

import { zweckErfuellt } from '@/lib/privacy/privacybee-cmp/dienste'
import { useSyncExternalStore } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { providerCmpApi, subscribeBannerSignals } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { readCmpApi } from '@/lib/privacy/privacybee-cmp/schnappschuss'
import { CMP_BANNER_RELEASE_AUTHORIZED, CMP_RELEASE_AUTHORIZED } from '@/lib/privacy/privacybee-cmp/vertrag'
import { twelveGoGenerischeSuche } from '@/lib/providers/twelve-go/affiliate/url'
import { ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'

function marketingErlaubt() {
  try {
    // Auch gefälschte Browser-Schalter dürfen die Quellfreigaben nicht ersetzen.
    if (!CMP_BANNER_RELEASE_AUTHORIZED || !CMP_RELEASE_AUTHORIZED) return false
    const stand = readCmpApi(providerCmpApi())
    return zweckErfuellt('twelveGoAffiliate', stand)
  } catch {
    return false
  }
}

// Einziger belegter Streckenpfad im archivierten 12Go-HTML. Kein Slug aus Nutzereingaben.
export default function TwelveGoLink({ bangkokKohChang = false }: { bangkokKohChang?: boolean }) {
  const freigabe = useSyncExternalStore(subscribeBannerSignals, marketingErlaubt, () => false)
  const neutral = bangkokKohChang ? 'https://12go.asia/de/travel/bangkok/koh-chang?curr=CHF' : 'https://12go.asia/'
  return (
    <a
      href={neutral}
      target="_blank"
      rel="noopener noreferrer sponsored"
      data-twelve-go-art={bangkokKohChang ? 'route' : 'generic'}
      className={ORGANISIEREN_SEKUNDAER_KLASSE + ' max-w-full whitespace-normal'}
      onClick={event => {
        // Kopieren, Kontextmenü und alternative Navigation behalten immer das neutrale Ziel.
        if (bangkokKohChang || !freigabe || !event.isTrusted || event.defaultPrevented ||
          event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        if (!marketingErlaubt()) return
        event.preventDefault()
        window.open(twelveGoGenerischeSuche(), '_blank', 'noopener,noreferrer')
      }}
    >
      Bei 12Go suchen
      <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="sr-only">, neuer Tab</span>
    </a>
  )
}
