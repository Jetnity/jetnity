import { open } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import { airaloP2FeedAbrufen } from '@/lib/providers/airalo-link/abruf'
import { airaloP2PreviewEntscheiden, airaloP2PreviewUmgebungLesen } from '@/lib/providers/airalo-link/preview-gate'
import { snapshotErstellen } from '@/lib/providers/airalo-link/snapshot'

export async function einmalig(pfad: string, optionen: Parameters<typeof airaloP2FeedAbrufen>[0] = {}) {
  const umgebung = optionen.umgebung ?? airaloP2PreviewUmgebungLesen()
  if (!isAbsolute(pfad) || !airaloP2PreviewEntscheiden(umgebung).offen) throw new Error('GESCHLOSSEN')
  // Auch nach Fehlern bleibt die Reservierung bestehen. Kein automatischer Zweitversuch.
  const datei = await open(pfad, 'wx', 0o600)
  try {
    const ergebnis = await airaloP2FeedAbrufen({ ...optionen, umgebung })
    if (!ergebnis.ok || !ergebnis.feed || !ergebnis.abrufzeit || !ergebnis.quelle) throw new Error(ergebnis.diagnose)
    const snapshot = snapshotErstellen(ergebnis.feed, ergebnis.abrufzeit, ergebnis.quelle)
    await datei.writeFile(JSON.stringify(snapshot))
    return snapshot.ursprung
  } finally {
    await datei.close()
  }
}
