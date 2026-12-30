'use client'

import { useSyncExternalStore } from 'react'

import { bannerReady, subscribeBannerSignals } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { readCmpApi } from '@/lib/privacy/privacybee-cmp/schnappschuss'
import { CMP_PREFERENCES_CLASS } from '@/lib/privacy/privacybee-cmp/vertrag'

const SURFACE =
  'inline-flex min-h-11 w-full min-w-0 items-center justify-center whitespace-normal break-words rounded-lg border border-border bg-card px-4 py-3 text-center text-base font-semibold text-foreground'

const FOOTER =
  'inline-flex min-h-11 min-w-0 max-w-full items-center whitespace-normal break-words rounded-control text-left text-sm text-muted-foreground hover:text-foreground'

function preferencesVisible(): boolean {
  if (!bannerReady()) return false
  try {
    const read = readCmpApi(window.PrivacyBee)
    return read.status === 'explicit' || read.reason === 'no_explicit_consent'
  } catch {
    return false
  }
}

const serverHidden = () => false

/** Official preferences control. Readiness is not permission to execute a provider. */
export function PrivacyBeeCmpPreferences({ appearance = 'surface' }: { appearance?: 'footer' | 'surface' }) {
  const visible = useSyncExternalStore(subscribeBannerSignals, preferencesVisible, serverHidden)
  if (!visible) return null
  const link = (
    <a
      href="#"
      className={`${appearance === 'footer' ? FOOTER : SURFACE} ${CMP_PREFERENCES_CLASS} focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`}
      data-cmp-preferences={appearance}
      onKeyDown={event => {
        // Enter activates links natively. Forward Space once to the same delegated click.
        if (event.key === ' ' || (event.key === 'Enter' && event.repeat)) event.preventDefault()
      }}
      onKeyUp={event => {
        if (event.key === ' ') event.currentTarget.click()
      }}
    >
      {appearance === 'footer' ? 'Datenschutz-Einstellungen' : 'Datenschutzeinstellungen öffnen'}
    </a>
  )
  if (appearance === 'footer') return <li>{link}</li>
  return link
}
