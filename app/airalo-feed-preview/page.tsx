import { FeedPreviewAnsicht, FeedPreviewGeschlossen } from '@/components/trips/organisieren/esim-link/FeedPreview'
import { airaloP2PreviewEntscheiden, airaloP2PreviewUmgebungLesen } from '@/lib/providers/airalo-link/preview-gate'

export const dynamic = 'force-dynamic'

export default async function AiraloFeedPreviewSeite() {
  const entscheid = airaloP2PreviewEntscheiden(airaloP2PreviewUmgebungLesen())
  if (!entscheid.offen) {
    return <FeedPreviewGeschlossen grund={entscheid.grund} />
  }

  const pfad = process.env.AIRALO_P2_SNAPSHOT
  if (pfad !== undefined) {
    const { snapshotLesen } = await import('@/lib/providers/airalo-link/snapshot')
    const snapshot = await snapshotLesen(pfad).catch(() => null)
    if (!snapshot) return <FeedPreviewGeschlossen grund="SNAPSHOT" />
    return <FeedPreviewAnsicht {...snapshot} status="SNAPSHOT" />
  }

  const [{ airaloP2FeedLesen }, { AIRALO_P2_SYNTHETISCHES_XML }] = await Promise.all([
    import('@/lib/providers/airalo-link/parser'),
    import('@/lib/trips/airalo-p2-link/fixture'),
  ])
  const lesung = airaloP2FeedLesen(AIRALO_P2_SYNTHETISCHES_XML)
  return <FeedPreviewAnsicht lesung={lesung} status="FIXTURE" abrufzeit={null} />
}
