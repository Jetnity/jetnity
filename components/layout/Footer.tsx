import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'

import FooterSitzung from '@/components/layout/FooterSitzung'
import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import { PrivacyBeeCmpPreferences } from '@/components/privacy/PrivacyBeeCmpPreferences'
import GastCreateLink from '@/components/trips/GastCreateLink'
import { cn } from '@/lib/utils'

const linkKlasse =
  'inline-flex min-h-11 min-w-0 max-w-full items-center rounded-control text-sm text-muted-foreground hover:text-foreground'

/** Fuss der öffentlichen Seiten. Jedes Ziel steht hier genau einmal; die Sitzung steht ruhig in der letzten Zeile. */
export default function Footer() {
  return (
    <footer className="border-t border-border bg-card pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-foreground">
      <div className={`${SEITENBREITE} py-10 [overflow-wrap:anywhere] sm:py-12`}>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-12">
          <div className="min-w-0">
            <Link href="/" className="fuss-marke -ml-5 inline-flex min-h-11 min-w-0 max-w-full items-center rounded-control px-2" aria-label="Jetnity Startseite">
              <Image
                src="/brand/jetnity-logo.png"
                alt=""
                width={384}
                height={128}
                unoptimized
                sizes="144px"
                className="h-[48px] w-auto max-w-full object-contain"
                style={{ width: 'auto', height: '48px' }}
              />
            </Link>
            <p className="mt-2 text-sm text-muted-foreground">Deine ganze Reise an einem Ort.</p>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
            <Spalte titel="Planen">
              <li><GastCreateLink createHref="/planen" createLabel="Reise planen" className={linkKlasse} /></li>
              <li><Link href="/reisen" className={linkKlasse}>Meine Reisen</Link></li>
              <li><Link href="/entdecken" className={linkKlasse}>Entdecken</Link></li>
              <li><Link href="/einreise" className={linkKlasse}>Einreise prüfen</Link></li>
              <li><Link href="/preise" className={linkKlasse}>Preise</Link></li>
            </Spalte>
            <Spalte titel="Rechtliches">
              <li><Link href="/impressum" className={linkKlasse}>Impressum</Link></li>
              <li><Link href="/privacy" className={linkKlasse}>Datenschutz</Link></li>
              <li><Link href="/terms" className={linkKlasse}>AGB</Link></li>
              <li><Link href="/datenquellen" className={linkKlasse}>Datenquellen</Link></li>
              <PrivacyBeeCmpPreferences appearance="footer" />
            </Spalte>
            {/* Auf dem Telefon eine Zeile unter den beiden Spalten, damit keine halbe Reihe leer bleibt. */}
            <Spalte titel="Hilfe" className="col-span-2 sm:col-span-1" listenKlasse="flex flex-wrap gap-x-6 sm:block">
              <li><Link href="/#so-funktionierts" className={linkKlasse}>So funktioniert’s</Link></li>
              <li><Link href="/#fragen" className={linkKlasse}>Häufige Fragen</Link></li>
              <li><a href="mailto:info@jetnity.ch" className={linkKlasse}>info@jetnity.ch</a></li>
            </Spalte>
          </div>
        </div>

        <div className="mt-8 flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-border pt-4 text-meta text-muted-foreground">
          <p className="min-w-0">© {new Date().getFullYear()} Jetnity</p>
          <ul className="flex min-w-0 flex-wrap items-center gap-x-6"><FooterSitzung /></ul>
        </div>
      </div>
    </footer>
  )
}

function Spalte({ titel, className, listenKlasse, children }: {
  titel: string
  className?: string
  listenKlasse?: string
  children: ReactNode
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <h2 className="text-sm font-semibold text-foreground">{titel}</h2>
      <ul className={cn('mt-1 min-w-0', listenKlasse)}>{children}</ul>
    </div>
  )
}
