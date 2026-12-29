import { mkdir, open } from 'node:fs/promises'
import { airaloP2FeedAbrufen } from '@/lib/providers/airalo-link/abruf'
import { airaloP2PreviewEntscheiden, airaloP2PreviewUmgebungLesen } from '@/lib/providers/airalo-link/preview-gate'
import { AIRALO_P2_SNAPSHOT_ORDNER, AIRALO_P2_SNAPSHOT_PFAD } from '@/lib/providers/airalo-link/quelle'
import { snapshotErstellen } from '@/lib/providers/airalo-link/snapshot'

export async function einmalig(pfad: string = AIRALO_P2_SNAPSHOT_PFAD, optionen: Parameters<typeof airaloP2FeedAbrufen>[0] = {}) {
  const umgebung = optionen.umgebung ?? airaloP2PreviewUmgebungLesen()
  if (pfad !== AIRALO_P2_SNAPSHOT_PFAD || !airaloP2PreviewEntscheiden(umgebung).offen) throw new Error('GESCHLOSSEN')
  await mkdir(AIRALO_P2_SNAPSHOT_ORDNER, { recursive: true, mode: 0o700 })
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
