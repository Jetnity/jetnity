import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import '@/components/trips/organisieren/esim-link/esim-link.css'

export const metadata: Metadata = {
  title: 'Airalo-Feed-Preview',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default function AiraloFeedPreviewLayout({ children }: { children: ReactNode }) {
  return children
}
