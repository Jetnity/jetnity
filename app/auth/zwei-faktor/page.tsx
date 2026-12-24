import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { Markenrahmen } from '@/components/layout/Markenrahmen'
import { zweiFaktorZiel } from '@/lib/auth/naechstes-ziel'
import { sitzungAalPruefen } from '@/lib/auth/sitzung-aal'
import { leseOptionalRequestParam, type PageRequestParam } from '@/lib/next/request-api'
import { createServerComponentClient } from '@/lib/supabase/server'
import ZweiFaktorClient from './ZweiFaktorClient'

export const metadata: Metadata = {
  title: 'Zweiten Faktor bestätigen',
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

// Dieselbe Prüfung wie im Proxy. Sie entscheidet hier umgekehrt: Wer den Faktor
// erfüllt hat, geht weiter. Dadurch kann keine Schleife entstehen.
export default async function ZweiFaktorPage({
  searchParams,
}: {
  searchParams?: PageRequestParam<{ next?: string }>
}) {
  const params = await leseOptionalRequestParam(searchParams)
  const ziel = zweiFaktorZiel(params?.next)
  const { auth } = await createServerComponentClient()
  const { data } = await auth.getUser()
  if (!data.user) redirect(`/login?next=${encodeURIComponent(ziel)}`)
  if ((await sitzungAalPruefen(auth, data.user)) === 'erfuellt') redirect(ziel)

  return (
    <Markenrahmen>
      <ZweiFaktorClient ziel={ziel} />
    </Markenrahmen>
  )
}
