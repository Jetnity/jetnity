// app/(public)/register/page.tsx
import { redirect } from 'next/navigation'

import RegisterForm from '@/components/auth/RegisterForm'
import { anmeldeSeiteZiel } from '@/lib/auth/naechstes-ziel'
import { oauthFreigabeLesen } from '@/lib/auth/oauth-anbieter-lesen'
import { leseRequestParam, type PageRequestParam } from '@/lib/next/request-api'
import { createServerComponentClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'Registrieren',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'
export const revalidate = 0

type RegisterSearchParams = { next?: string }

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: PageRequestParam<RegisterSearchParams>
}) {
  const supabase = await createServerComponentClient()
  const { data } = await supabase.auth.getUser()
  const params = await leseRequestParam(searchParams)
  const ziel = anmeldeSeiteZiel(data.user, params.next)
  if (ziel) redirect(ziel)

  return (
    <main className="flex min-h-[70dvh] items-center justify-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-md rounded-card border border-border bg-card p-6 sm:p-8">
        <RegisterForm next={params.next ?? null} oauth={oauthFreigabeLesen()} />
      </div>
    </main>
  )
}
