// app/(public)/login/page.tsx
import { redirect } from 'next/navigation'

import LoginForm from '@/components/auth/LoginForm'
import { passkeysServerAktiviertLesen } from '@/lib/auth/account-security-passkeys-lesen'
import { kontoAnzeigesprache } from '@/lib/localization/konto-anzeigesprache'
import { anmeldeSeiteZiel } from '@/lib/auth/naechstes-ziel'
import { wiederherstellungAnbieten } from '@/lib/auth/mfa-nachweis'
import { oauthFreigabeLesen } from '@/lib/auth/oauth-anbieter-lesen'
import { leseRequestParam, type PageRequestParam } from '@/lib/next/request-api'
import { createServerComponentClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'Login',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'
export const revalidate = 0

type LoginSearchParams = { next?: string }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: PageRequestParam<LoginSearchParams>
}) {
  const sprache = await kontoAnzeigesprache()
  const supabase = await createServerComponentClient()
  const { data } = await supabase.auth.getUser()
  const params = await leseRequestParam(searchParams)
  const ziel = anmeldeSeiteZiel(data.user, params.next)
  if (ziel) redirect(ziel)

  return (
    <main className="flex min-h-[70dvh] items-center justify-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-md rounded-card border border-border bg-card p-6 sm:p-8">
        <LoginForm next={params.next ?? null} oauth={oauthFreigabeLesen()} sprache={sprache} passkeysServerAktiviert={passkeysServerAktiviertLesen()} wiederherstellungAktiv={await wiederherstellungAnbieten(process.env)} />
      </div>
    </main>
  )
}
