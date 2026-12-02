// app/layout.tsx
import '../styles/globals.css'
/* Homepage and light-workspace presentation only. Green workspace, metadata and providers stay in their own files. */
import '../styles/white-mint.css'
import '../styles/startseite.css'
/* Bildnennung: das ⓘ am Bild, auf öffentlichen Seiten und im Arbeitsbereich dasselbe Bauteil. */
import '../styles/bildnachweis.css'
import '@/components/trips/organisieren/auswahl/suchauswahl.css'
import type { Metadata, Viewport } from 'next'
import { Toaster } from 'sonner'

import { PrivacyBeeCmpBoundary } from '@/components/privacy/PrivacyBeeCmpBoundary'
import { productionBootstrapSource } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { htmlRobots, oeffentlicheMetadataOrigin } from '@/lib/seo/oeffentliche-metadata'
import { TEILENBILD } from '@/lib/seo/startseitenbild'
import { WORKSPACE_THEME_BOOT } from '@/lib/ui/workspace-theme-boot'

const CMP_BOOTSTRAP = productionBootstrapSource()

export const runtime = 'nodejs' // gesamte App standardmäßig auf Node.js

const OEFFENTLICHE_METADATA_ORIGIN = oeffentlicheMetadataOrigin()

export const metadata: Metadata = {
  metadataBase: new URL(OEFFENTLICHE_METADATA_ORIGIN),
  applicationName: 'Jetnity',
  title: {
    template: '%s – Jetnity',
    default: 'Jetnity – Deine ganze Reise',
  },
  description: 'Plane, organisiere und erlebe deine Reise an einem Ort.',
  robots: htmlRobots(),
  openGraph: {
    type: 'website',
    url: OEFFENTLICHE_METADATA_ORIGIN,
    siteName: 'Jetnity',
    title: 'Jetnity – Deine ganze Reise',
    description: 'Plane, organisiere und erlebe deine Reise an einem Ort.',
    images: [{ url: `${OEFFENTLICHE_METADATA_ORIGIN}${TEILENBILD.pfad}`, type: TEILENBILD.mime, width: TEILENBILD.breite, height: TEILENBILD.hoehe, alt: TEILENBILD.alt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Jetnity – Deine ganze Reise',
    description: 'Plane, organisiere und erlebe deine Reise an einem Ort.',
    images: [{ url: `${OEFFENTLICHE_METADATA_ORIGIN}${TEILENBILD.pfad}`, alt: TEILENBILD.alt }],
  },
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Jetnity',
    statusBarStyle: 'default',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
  themeColor: '#F2F7F4',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script id="jetnity-workspace-theme" dangerouslySetInnerHTML={{ __html: WORKSPACE_THEME_BOOT }} />
        <meta name="impact-site-verification" {...{ value: '177c4d97-907d-430b-94d3-f56e271e2508' }} />
      </head>
      {/* Die Dokumentflaeche bleibt das gemeinsame Token in globals.css.
          styles/white-mint.css faerbt Ueberdehnen und Koernung nur, solange
          die Startseite oder der helle Workspace sichtbar sind. */}
      <body className="min-h-screen text-foreground antialiased">
        <script id="jetnity-cmp-bootstrap" dangerouslySetInnerHTML={{ __html: CMP_BOOTSTRAP }} />
        <PrivacyBeeCmpBoundary />
        {children}
        <Toaster position="top-right" richColors closeButton expand />
        <div id="portal-root" />
      </body>
    </html>
  )
}
