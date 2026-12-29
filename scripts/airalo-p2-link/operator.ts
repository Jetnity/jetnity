import { constants } from 'node:fs'
import { mkdir, open } from 'node:fs/promises'
import { dirname } from 'node:path'
import { airaloP2FeedAbrufen } from '@/lib/providers/airalo-link/abruf'
import { airaloP2PreviewEntscheiden, airaloP2PreviewUmgebungLesen } from '@/lib/providers/airalo-link/preview-gate'
import { AIRALO_P2_SNAPSHOT_PFAD } from '@/lib/providers/airalo-link/quelle'
import { snapshotDateiPruefen, snapshotErstellen, snapshotOrdnerPruefen, snapshotTestpfad } from '@/lib/providers/airalo-link/snapshot'

export async function einmalig(pfad: string = AIRALO_P2_SNAPSHOT_PFAD, optionen: Parameters<typeof airaloP2FeedAbrufen>[0] = {}) {
  const { fetchImpl, jetzt } = optionen
  const umgebung = optionen.umgebung ?? airaloP2PreviewUmgebungLesen()
  if (!airaloP2PreviewEntscheiden(umgebung).offen) throw new Error('GESCHLOSSEN')
  const testpfad = snapshotTestpfad()
  if (testpfad ? pfad !== testpfad || typeof fetchImpl !== 'function'
    : pfad !== AIRALO_P2_SNAPSHOT_PFAD || fetchImpl) throw new Error('GESCHLOSSEN')

  try {
    await snapshotOrdnerPruefen(pfad)
  } catch (fehler) {
    if ((fehler as NodeJS.ErrnoException).code !== 'ENOENT') throw fehler
    await mkdir(dirname(pfad), { mode: 0o700 })
    await snapshotOrdnerPruefen(pfad)
  }
  // O_EXCL reserviert einmalig. Auch nach Fehlern bleibt der Eintrag bestehen.
  const datei = await open(pfad, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
  try {
    snapshotDateiPruefen(await datei.stat())
    const ergebnis = await airaloP2FeedAbrufen({ umgebung, fetchImpl, jetzt })
    if (!ergebnis.ok || !ergebnis.feed || !ergebnis.abrufzeit || !ergebnis.quelle) throw new Error(ergebnis.diagnose)
    const snapshot = snapshotErstellen(ergebnis.feed, ergebnis.abrufzeit, ergebnis.quelle)
    await datei.writeFile(JSON.stringify(snapshot))
    return snapshot.ursprung
  } finally {
    await datei.close()
  }
}
