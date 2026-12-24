export const dynamic = 'force-dynamic'

import type { Metadata } from 'next'
import EinstellungenInhalt from '@/components/account/ui-einstellungen-1/EinstellungenInhalt'
import { uiEinstellungenFuerSeite } from '@/lib/account/ui-einstellungen-1/server'
import { uiEinstellungenNeuLaden, uiEinstellungenSpeichern } from '@/lib/account/ui-einstellungen-1/aktionen'

export const metadata: Metadata = { title: 'Einstellungen – Admin' }

export default async function SettingsPage() {
  const initial = await uiEinstellungenFuerSeite()
  return <EinstellungenInhalt initial={initial} bereich="admin" speichern={uiEinstellungenSpeichern} neuLaden={uiEinstellungenNeuLaden} />
}
