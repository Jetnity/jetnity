'use client'

import * as React from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  bestaetigungErneutAbgelaufeneSperrenEntfernen,
  bestaetigungErneutSenden,
  bestaetigungErneutSperreRestMs,
} from '@/lib/auth/bestaetigung-erneut'
import { supabase } from '@/lib/supabase/client'

export default function BestaetigungErneut({
  email,
  next,
  emailFragen = false,
}: {
  email?: string
  next: string
  emailFragen?: boolean
}) {
  const [eingabe, setEingabe] = React.useState(email ?? '')
  const [pending, setPending] = React.useState(false)
  const [meldung, setMeldung] = React.useState<string | null>(null)
  const [gesperrtBis, setGesperrtBis] = React.useState(0)
  const [jetzt, setJetzt] = React.useState(() => Date.now())
  const gesperrt = pending || jetzt < gesperrtBis
  const zielEmail = emailFragen ? eingabe : (email ?? eingabe)

  React.useEffect(() => {
    if (gesperrtBis <= Date.now()) return
    const timer = window.setTimeout(() => setJetzt(Date.now()), gesperrtBis - Date.now())
    return () => window.clearTimeout(timer)
  }, [gesperrtBis])

  React.useEffect(() => {
    return () => {
      bestaetigungErneutAbgelaufeneSperrenEntfernen()
    }
  }, [])

  const anfordern = async () => {
    if (gesperrt) return
    setPending(true)
    setMeldung(null)
    try {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : process.env.NEXT_PUBLIC_SITE_URL ?? ''
      const ergebnis = await bestaetigungErneutSenden({
        email: zielEmail,
        origin,
        next,
        auth: supabase.auth,
      })
      setMeldung(ergebnis.meldung)
      const rest = bestaetigungErneutSperreRestMs(zielEmail)
      setGesperrtBis(rest > 0 ? Date.now() + rest : 0)
      setJetzt(Date.now())
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mt-3 space-y-2">
      {emailFragen ? (
        <div className="space-y-2">
          <Label htmlFor="bestaetigung-erneut-email">E-Mail für die Bestätigung</Label>
          <Input
            id="bestaetigung-erneut-email"
            type="email"
            autoComplete="email"
            value={eingabe}
            onChange={(event) => setEingabe(event.target.value)}
          />
        </div>
      ) : null}
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={gesperrt}
        isLoading={pending}
        loadingText="Wird angefordert…"
        onClick={() => void anfordern()}
      >
        Bestätigungsmail erneut senden
      </Button>
      {meldung ? (
        <p role="status" className="text-sm text-muted-foreground">
          {meldung}
        </p>
      ) : null}
    </div>
  )
}
