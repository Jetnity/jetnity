'use client'

import type { ReactNode } from 'react'
import { PrivacyBeeCmpPreferences } from './PrivacyBeeCmpPreferences'

export default function DatenschutzHinweis({ children }: { children: ReactNode }) {
  return <div className="grid min-w-0 gap-1 text-sm text-foreground" data-datenschutz-hinweis="">
    <div>{children}</div>
    <div className="max-w-fit empty:hidden"><PrivacyBeeCmpPreferences /></div>
  </div>
}
