import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import KontoAbo from '@/components/abo/KontoAbo'
import { zweiFaktorSeite } from '@/lib/auth/naechstes-ziel'
import { zweiterFaktorFehlt } from '@/lib/auth/zweiter-faktor-pflicht'
import { kontoAnzeige } from '@/lib/jetnity-pro/lesen-server'
import { createServerComponentClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Dein Abo · Jetnity Pro' }

export default async function AboSeite() {
  const client = await createServerComponentClient()
  const { data: { user }, error } = await client.auth.getUser()
  if (error || !user || user.is_anonymous !== false) redirect('/login')
  if (await zweiterFaktorFehlt(client.auth, user)) redirect(zweiFaktorSeite('/account/abo'))
  return <KontoAbo stand={await kontoAnzeige(user)} />
}
