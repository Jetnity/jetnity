import * as React from 'react'
import { createRoot } from 'react-dom/client'

import { reisen } from './reisen'
import Verbindungen from './Verbindungen'

export function vorschau(element: HTMLElement, fall: keyof typeof reisen) {
  // Optionale Zwecke verweigert. Der Plan darf weder eine Freigabe noch Speicher voraussetzen.
  Object.defineProperty(window, 'PrivacyBee', { value: {
    hasExplicitConsent: () => true, getConsent: (k: string) => ['SECURITY_STORAGE', 'FUNCTIONALITY_STORAGE'].includes(k),
    getAllConsents: () => ({ SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true, ANALYTICS_STORAGE: false,
      AD_STORAGE: false, AD_USER_DATA: false, AD_PERSONALIZATION: false, PERSONALIZATION_STORAGE: false }),
  } })
  const reise = reisen[fall]()
  const vorher = JSON.stringify(reise)
  createRoot(element).render(<Verbindungen reise={reise} />)
  return () => JSON.stringify(reise) === vorher
}
