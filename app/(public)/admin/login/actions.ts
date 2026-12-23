'use server'

import { redirect } from 'next/navigation'
import { createServerActionClient } from '@/lib/supabase/server'
import { evaluateAdminAccess } from '@/lib/auth/admin-guard'
import {
  ADMIN_STEP_UP_PFAD,
  adminLoginSollAbmelden,
  entscheideAdminLoginFortgang,
} from '@/lib/auth/admin-aal'
import { adminMagicLinkRedirect } from '@/lib/auth/admin-magic-link'

export type AuthState = {
  ok?: boolean
  error?: string
  magicSent?: boolean
}

/**
 * Hier stand bis Phase 1.3 eine zweite Zugangsliste – mit drei fest im
 * Quellcode hinterlegten Adressen und demselben `@jetnity.com`-Fallback wie im
 * Guard. Sie hatte zwei Nachteile:
 *
 * 1. Wer seine Berechtigung aus einer Datenbankrolle bezog, kam über dieses
 *    Formular trotzdem nicht hinein.
 * 2. Die Meldung „Diese E-Mail ist nicht freigegeben“ verriet vor der
 *    Anmeldung, welche Adressen Administrationsrechte haben.
 *
 * Das Formular beantwortet deshalb nur noch die Frage der Anmeldung. Über den
 * Zugang entscheidet danach dieselbe zentrale Stelle wie überall sonst.
 */
export async function signInWithPasswordAction(
  _prev: AuthState,
  formData: FormData
): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const password = String(formData.get('password') ?? '')

  if (!email) return { error: 'Bitte E-Mail eingeben.' }
  if (!password) return { error: 'Bitte Passwort eingeben.' }

  const supabase = await createServerActionClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { error: error.message }

  const decision = await evaluateAdminAccess({ surface: 'admin-login' })
  const fortgang = entscheideAdminLoginFortgang(decision)

  if (fortgang.art === 'freigeben') redirect('/admin')
  if (fortgang.art === 'step-up') redirect(ADMIN_STEP_UP_PFAD)

  // Ohne Berechtigung endet die Sitzung sofort wieder, damit dieses
  // Formular keine angemeldete Sitzung für andere Bereiche hinterlässt.
  // Ein AAL-Ausfall nach bestehender Berechtigung beendet sie nicht:
  // der Guard bleibt fail closed, der Step-up-Weg bleibt nutzbar.
  if (adminLoginSollAbmelden(fortgang)) {
    await supabase.auth.signOut()
  }

  return {
    error:
      fortgang.denial === 'lookup-failed' || fortgang.denial === 'aal-lookup-failed'
        ? 'Die Berechtigung konnte gerade nicht geprüft werden. Bitte später erneut versuchen.'
        : 'Dieses Konto hat keinen Zugang zur Administration.',
  }
}

export async function sendMagicLinkAction(
  _prev: AuthState,
  formData: FormData
): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  if (!email) return { error: 'Bitte E-Mail eingeben.' }

  const supabase = await createServerActionClient()
  const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  // Magic-Link landet auf dem bestehenden PKCE-Callback. `weiter=admin` ist
  // kein Consumer-`next` und öffnet `/admin` nicht über die Login-Allowlist.
  // `shouldCreateUser: false` verhindert neue Konten über dieses Formular.
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: adminMagicLinkRedirect(site),
      shouldCreateUser: false,
    },
  })

  if (error) {
    console.error('[admin-login] Magic-Link konnte nicht gesendet werden:', error.message)
  }

  // Immer dieselbe Antwort: Ob es zu dieser Adresse ein Konto gibt und ob es
  // berechtigt ist, gehört nicht in eine öffentliche Formularmeldung.
  return { ok: true, magicSent: true }
}
