import { NextResponse } from 'next/server'

import { airaloP2FeedAbrufen } from '@/lib/providers/airalo-link/abruf'
import { airaloP2PreviewEntscheiden, airaloP2PreviewUmgebungLesen } from '@/lib/providers/airalo-link/preview-gate'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function geschlossen(grund: string) {
  return NextResponse.json(
    { ok: false, diagnose: 'GESCHLOSSEN', grund, feed: null, abrufe: 0 },
    { status: 404, headers: { 'cache-control': 'no-store' } },
  )
}

export async function GET() {
  const entscheid = airaloP2PreviewEntscheiden(airaloP2PreviewUmgebungLesen())
  if (!entscheid.offen) return geschlossen(entscheid.grund)
  return NextResponse.json(
    { ok: false, diagnose: 'METHODE', hinweis: 'Nur ein einzelner manueller POST-Abruf ist vorgesehen.' },
    { status: 405, headers: { 'cache-control': 'no-store' } },
  )
}

export async function POST() {
  const umgebung = airaloP2PreviewUmgebungLesen()
  const entscheid = airaloP2PreviewEntscheiden(umgebung)
  if (!entscheid.offen) return geschlossen(entscheid.grund)
  const ergebnis = await airaloP2FeedAbrufen({ umgebung })
  return NextResponse.json(
    {
      ok: ergebnis.ok,
      diagnose: ergebnis.diagnose,
      abrufzeit: ergebnis.abrufzeit,
      quelle: ergebnis.quelle,
      aktualitaet: ergebnis.feed?.aktualitaet ?? 'Aktualität nicht bestätigt',
      anzahl: ergebnis.feed?.angebote.length ?? 0,
      abrufe: ergebnis.abrufe,
    },
    { status: ergebnis.ok ? 200 : 409, headers: { 'cache-control': 'no-store' } },
  )
}
