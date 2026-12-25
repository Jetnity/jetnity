'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import PublicNavbar from '@/components/layout/PublicNavbar'
import Footer from '@/components/layout/Footer'
import BackToTop from '@/components/layout/BackToTop'
import SkipToContentLink from '@/components/layout/SkipToContentLink'
import WorkspaceShell from './WorkspaceShell'

export default function PublicChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const workspace = pathname === '/planen' || pathname === '/reisen' || pathname.startsWith('/reisen/')
  if (workspace) return <WorkspaceShell contentId="public-content">{children}</WorkspaceShell>
  // Alle öffentlichen Seiten folgen derselben Darstellung wie der Arbeitsbereich
  // (DESIGN_SYSTEM.md 6.27). Das Boot-Skript setzt sie vor dem ersten Bild.
  // Bei stark vergrösserter Schrift bricht ein langes Wort um, statt über den Rand zu ragen, wie im Arbeitsbereich.
  return <>
    <SkipToContentLink targetId="public-content" />
    <div className="relative flex min-h-dvh flex-col bg-background" data-white-mint="home">
      <PublicNavbar />
      <div id="public-content" tabIndex={-1} className="min-w-0 flex-1 outline-none [overflow-wrap:anywhere]">{children}</div>
      <Footer /><BackToTop />
    </div>
  </>
}
