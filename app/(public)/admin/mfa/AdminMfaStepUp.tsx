'use client'

import * as React from 'react'
import Link from 'next/link'
import { Loader2, ShieldCheck } from 'lucide-react'

import { MFATotpDialog } from '@/components/auth/MFATotpDialog'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase/client'
import { starteTotpChallengeAnzeige } from '@/lib/auth/mfa'
import { ADMIN_MFA_EINRICHTUNG } from '@/lib/auth/admin-aal'
import { zweiFaktorSeite } from '@/lib/auth/naechstes-ziel'
import { passkeySitzungBeenden } from '@/lib/auth/passkey-port'
import { bestaetigeAdminAal2Action } from './actions'
import { statusAktionHaupt, statusAktionNeben } from '@/components/ui/statuskarte'
import { cn } from '@/lib/utils'

export function AdminMfaStepUp({
  ziel,
  lookupFailed,
  wiederherstellungAktiv = false,
}: {
  ziel: string
  lookupFailed: boolean
  wiederherstellungAktiv?: boolean
}) {
  const [mfaOpen, setMfaOpen] = React.useState(false)
  const [factorId, setFactorId] = React.useState('')
  const [challengeId, setChallengeId] = React.useState('')
  const [keinFaktor, setKeinFaktor] = React.useState(false)
  const [error, setError] = React.useState<string | null>(
    lookupFailed ? 'Die Berechtigung konnte gerade nicht geprüft werden. Bitte später erneut versuchen.' : null,
  )
  const [busy, setBusy] = React.useState(!lookupFailed)
  const [abmeldung, setAbmeldung] = React.useState(false)
  const abmeldungRef = React.useRef(false)

  const pruefungStarten = React.useCallback((gilt: () => boolean) => {
    setBusy(true)
    setError(null)
    void starteTotpChallengeAnzeige(supabase)
      .then((anzeige) => {
        // Nach «Abbrechen» darf eine späte Antwort den Dialog nicht wieder öffnen.
        if (!gilt() || abmeldungRef.current) return
        if (anzeige.art === 'dialog') {
          setFactorId(anzeige.factorId)
          setChallengeId(anzeige.challengeId)
          setMfaOpen(true)
          setKeinFaktor(false)
          setError(null)
          return
        }
        if (anzeige.art === 'setup') {
          setKeinFaktor(true)
          setError(null)
          return
        }
        setError(anzeige.meldung)
      })
      .finally(() => {
        if (gilt()) setBusy(false)
      })
  }, [])

  React.useEffect(() => {
    if (lookupFailed) return
    let aktiv = true
    pruefungStarten(() => aktiv)
    return () => {
      aktiv = false
    }
  }, [lookupFailed, pruefungStarten])

  /** Die Anmeldung mit nur einem Faktor gälte sonst ausserhalb der Administration weiter. */
  async function abbrechen() {
    abmeldungRef.current = true
    setMfaOpen(false)
    setAbmeldung(true)
    setError(null)
    const ende = await passkeySitzungBeenden(supabase.auth)
    if (ende.beendet) {
      window.location.assign('/admin/login')
      return
    }
    abmeldungRef.current = false
    setAbmeldung(false)
    setError('Die Abmeldung konnte nicht bestätigt werden. Du bist noch angemeldet. Bitte versuche es erneut.')
  }

  return (
    <main className="min-h-[70dvh] px-4 pb-14 pt-6 sm:px-6 sm:pb-20 sm:pt-10">
      <div className="mx-auto w-full max-w-md rounded-panel border border-border bg-card p-6 shadow-card sm:p-8">
        <div className="mb-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-foreground">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-5 text-kicker uppercase text-muted-foreground">Administration</p>
          <h1 className="mt-2 text-title text-foreground">Zwei-Faktor-Bestätigung</h1>
          <p className="mt-2 text-meta text-muted-foreground">
            Für den Administrationsbereich ist eine aktuelle Zwei-Faktor-Bestätigung nötig.
          </p>
        </div>

        {busy || abmeldung ? (
          <p role="status" className="flex items-center gap-2 text-meta text-muted-foreground">
            <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
            {abmeldung ? 'Du wirst abgemeldet…' : 'Prüfung wird vorbereitet…'}
          </p>
        ) : null}

        {keinFaktor ? (
          <div className="space-y-4 text-body text-foreground">
            <p>
              Für diesen Zugang fehlt ein bestätigter Authenticator. Richte TOTP zuerst unter
              Konto → Sicherheit ein. Ohne bestätigten zweiten Faktor bleibt der Administrationsbereich
              geschlossen.
            </p>
            <Link className={statusAktionHaupt} href={ADMIN_MFA_EINRICHTUNG}>
              TOTP unter Sicherheit einrichten
            </Link>
          </div>
        ) : null}

        {error ? <p role="alert" className="text-meta text-destructive">{error}</p> : null}

        {!busy && !abmeldung && !keinFaktor && !lookupFailed ? (
          <button
            type="button"
            className={cn(statusAktionNeben, 'mt-4 w-full')}
            onClick={() => pruefungStarten(() => true)}
          >
            Code erneut anfordern
          </button>
        ) : null}

        <div className="mt-6 border-t border-border pt-4">
          <Button type="button" variant="ghost" disabled={abmeldung} className="min-h-11 w-full" onClick={() => void abbrechen()}>
            Abbrechen und abmelden
          </Button>
        </div>
      </div>

      <MFATotpDialog
        open={mfaOpen}
        onClose={() => void abbrechen()}
        supabase={supabase}
        factorId={factorId}
        challengeId={challengeId}
        wiederherstellungHref={wiederherstellungAktiv ? zweiFaktorSeite(ADMIN_MFA_EINRICHTUNG) : undefined}
        onVerified={() => {
          setMfaOpen(false)
          void bestaetigeAdminAal2Action(ziel).then((ergebnis) => {
            if (ergebnis?.error) setError(ergebnis.error)
          })
        }}
      />
    </main>
  )
}
