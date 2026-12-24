// components/auth/ZweiFaktorSchritt.tsx
//
// Der zweite Faktor als eigene Seite: TOTP, Wiederherstellungscode oder sauber
// abmelden. Benutzt von /auth/zwei-faktor und vom Passwort-Reset.

'use client'

import * as React from 'react'
import { ShieldCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Hinweis } from '@/components/ui/hinweis'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { securityFehlerAusUnbekannt, securityFehlerEinordnen } from '@/lib/auth/account-security-fehler'
import { startTotpChallenge } from '@/lib/auth/mfa'
import { passkeySitzungBeenden } from '@/lib/auth/passkey-port'
import { supabase } from '@/lib/supabase/client'

const ROUTE = '/api/auth/wiederherstellungscodes'

const CODE_FEHLER: Record<string, string> = {
  code_ungueltig: 'Dieser Wiederherstellungscode ist nicht gültig oder wurde schon benutzt.',
  gesperrt: 'Zu viele Versuche. Bitte warte 15 Minuten und versuche es dann erneut.',
  sitzung: 'Die Sitzung ist nicht mehr gültig. Bitte melde dich erneut an.',
  kein_faktor: 'Für dieses Konto ist keine Zwei-Faktor-Anmeldung mehr aktiv. Lade die Seite neu.',
  abschluss_offen:
    'Der Code stimmt, die Wiederherstellung ist aber noch nicht abgeschlossen. Gib denselben Code bitte noch einmal ein. Das geht 24 Stunden lang.',
  faktor_neu:
    'Die alte Authenticator-App wurde entfernt. Inzwischen wurde aber eine neue eingerichtet, deshalb bleibt die Zwei-Faktor-Anmeldung an. Bestätige mit der neuen App.',
  nicht_verfuegbar: 'Wiederherstellungscodes sind derzeit nicht verfügbar.',
}
const CODE_FEHLER_UNKLAR =
  'Das Ergebnis konnte nicht bestätigt werden. Versuche es bitte mit demselben Code noch einmal.'

export default function ZweiFaktorSchritt({
  titel = 'Zweiten Faktor bestätigen',
  text = 'Dein Konto ist mit einer Authenticator-App geschützt. Gib den aktuellen Code ein, um fortzufahren.',
  abgemeldetHref = '/login',
  onFertig,
}: {
  titel?: string
  text?: string
  abgemeldetHref?: string
  onFertig: () => void
}) {
  const [weg, setWeg] = React.useState<'totp' | 'code'>('totp')
  const [codeWeg, setCodeWeg] = React.useState<'laden' | 'aktiv' | 'nicht_verfuegbar' | 'fehler'>('laden')
  const [eingabe, setEingabe] = React.useState('')
  const [laeuft, setLaeuft] = React.useState(false)
  const [fehler, setFehler] = React.useState<string | null>(null)
  const [wiederhergestellt, setWiederhergestellt] = React.useState(false)
  const feldRef = React.useRef<HTMLInputElement>(null)
  const ergebnisRef = React.useRef<HTMLHeadingElement>(null)

  const codeWegPruefen = React.useCallback(async () => {
    setCodeWeg('laden')
    try {
      const antwort = await fetch(ROUTE, { cache: 'no-store', credentials: 'same-origin' })
      const inhalt = (await antwort.json()) as { ok?: boolean; code?: string }
      setCodeWeg(inhalt.ok ? 'aktiv' : inhalt.code === 'nicht_verfuegbar' ? 'nicht_verfuegbar' : 'fehler')
    } catch {
      setCodeWeg('fehler')
    }
  }, [])

  React.useEffect(() => {
    void codeWegPruefen()
  }, [codeWegPruefen])

  React.useEffect(() => {
    feldRef.current?.focus()
  }, [weg])

  React.useEffect(() => {
    if (wiederhergestellt) ergebnisRef.current?.focus()
  }, [wiederhergestellt])

  function wegWechseln(naechster: 'totp' | 'code') {
    setWeg(naechster)
    setEingabe('')
    setFehler(null)
  }

  async function totpBestaetigen(): Promise<void> {
    try {
      const ids = await startTotpChallenge(supabase)
      const { error } = await supabase.auth.mfa.verify({ ...ids, code: eingabe })
      if (error) throw error
      onFertig()
    } catch (err: unknown) {
      const gelesen = securityFehlerAusUnbekannt(err)
      setFehler(securityFehlerEinordnen({ vorgang: 'verify', ...gelesen }).text)
      setEingabe('')
      feldRef.current?.focus()
    }
  }

  async function codeEinloesen(): Promise<void> {
    let inhalt: { ok?: boolean; code?: string }
    try {
      const antwort = await fetch(`${ROUTE}/einloesen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ code: eingabe }),
      })
      inhalt = (await antwort.json()) as { ok?: boolean; code?: string }
    } catch {
      setFehler(CODE_FEHLER_UNKLAR)
      return
    }
    if (!inhalt.ok) {
      setFehler(CODE_FEHLER[inhalt.code ?? ''] ?? CODE_FEHLER_UNKLAR)
      feldRef.current?.focus()
      return
    }
    setEingabe('')
    // Das bisherige Token kennt den entfernten Faktor noch.
    const { error } = await supabase.auth.refreshSession()
    if (error) {
      await passkeySitzungBeenden(supabase.auth)
      window.location.assign(abgemeldetHref)
      return
    }
    setWiederhergestellt(true)
  }

  async function absenden(ereignis: React.FormEvent) {
    ereignis.preventDefault()
    if (laeuft) return
    setFehler(null)
    if (weg === 'totp' && eingabe.length !== 6) {
      setFehler('Bitte 6-stelligen Code eingeben.')
      feldRef.current?.focus()
      return
    }
    if (weg === 'code' && !eingabe.trim()) {
      setFehler('Bitte einen Wiederherstellungscode eingeben.')
      feldRef.current?.focus()
      return
    }
    setLaeuft(true)
    await (weg === 'totp' ? totpBestaetigen() : codeEinloesen())
    setLaeuft(false)
  }

  async function abbrechen() {
    setLaeuft(true)
    setFehler(null)
    const ende = await passkeySitzungBeenden(supabase.auth)
    if (ende.beendet) {
      window.location.assign(abgemeldetHref)
      return
    }
    setLaeuft(false)
    setFehler('Die Abmeldung konnte nicht bestätigt werden. Bitte versuche es erneut.')
  }

  if (wiederhergestellt) {
    return (
      <div data-zwei-faktor="wiederhergestellt" className="mx-auto w-full max-w-md space-y-6 rounded-panel border border-border bg-card p-6 shadow-card sm:p-8">
        <h1 ref={ergebnisRef} tabIndex={-1} className="text-title text-foreground focus-visible:outline-none">
          Dein Zugang ist wiederhergestellt
        </h1>
        <Hinweis ton="aufgabe" titel="Die Zwei-Faktor-Anmeldung ist jetzt aus">
          <p>
            Die bisherige Authenticator-App wurde entfernt und deine übrigen Codes gelten nicht mehr. Andere
            Geräte wurden abgemeldet. Richte die App unter Konto → Sicherheit neu ein.
          </p>
        </Hinweis>
        <Button type="button" className="w-full" onClick={onFertig}>Weiter</Button>
      </div>
    )
  }

  const istTotp = weg === 'totp'
  return (
    <div data-zwei-faktor={weg} className="mx-auto w-full max-w-md rounded-panel border border-border bg-card p-6 shadow-card sm:p-8">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-foreground">
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-title text-foreground">{titel}</h1>
      <p className="mt-2 text-meta text-muted-foreground">
        {istTotp
          ? text
          : 'Gib einen deiner gespeicherten Codes ein. Danach ist die Zwei-Faktor-Anmeldung aus und du richtest sie neu ein.'}
      </p>

      <form noValidate onSubmit={(ereignis) => void absenden(ereignis)} className="mt-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="zwei-faktor-code">{istTotp ? '6-stelliger Code' : 'Wiederherstellungscode'}</Label>
          <Input
            key={weg}
            id="zwei-faktor-code"
            ref={feldRef}
            inputMode={istTotp ? 'numeric' : 'text'}
            autoComplete={istTotp ? 'one-time-code' : 'off'}
            autoCapitalize={istTotp ? undefined : 'characters'}
            spellCheck={false}
            placeholder={istTotp ? '123456' : 'XXXX-XXXX-XXXX-XXXX'}
            aria-invalid={fehler ? true : undefined}
            aria-describedby={fehler ? 'zwei-faktor-fehler' : undefined}
            value={eingabe}
            onChange={(ereignis) =>
              setEingabe(istTotp ? ereignis.target.value.replace(/\D/g, '').slice(0, 6) : ereignis.target.value.slice(0, 64))
            }
          />
        </div>

        {fehler ? (
          <Hinweis ton="dringend" role="alert">
            <p id="zwei-faktor-fehler">{fehler}</p>
          </Hinweis>
        ) : null}

        <Button type="submit" disabled={laeuft} className="w-full">
          {laeuft ? 'Bitte warten…' : istTotp ? 'Bestätigen' : 'Code einlösen'}
        </Button>
      </form>

      <div className="mt-4 flex flex-col gap-2">
        {!istTotp ? (
          <Button type="button" variant="outline" disabled={laeuft} className="min-h-11 w-full" onClick={() => wegWechseln('totp')}>
            Authenticator-App verwenden
          </Button>
        ) : codeWeg === 'aktiv' ? (
          <Button type="button" variant="outline" disabled={laeuft} className="min-h-11 w-full" onClick={() => wegWechseln('code')}>
            Wiederherstellungscode verwenden
          </Button>
        ) : codeWeg === 'fehler' ? (
          <Button type="button" variant="outline" disabled={laeuft} className="min-h-11 w-full" onClick={() => void codeWegPruefen()}>
            Wiederherstellungscodes erneut prüfen
          </Button>
        ) : codeWeg === 'nicht_verfuegbar' ? (
          <p className="text-meta text-muted-foreground">
            Wiederherstellungscodes sind derzeit nicht verfügbar. Du brauchst die eingerichtete Authenticator-App.
          </p>
        ) : null}
        <Button type="button" variant="ghost" disabled={laeuft} className="min-h-11 w-full" onClick={() => void abbrechen()}>
          Abbrechen und abmelden
        </Button>
      </div>
    </div>
  )
}
