import { FeedPreviewAnsicht, FeedPreviewGeschlossen } from '@/components/trips/organisieren/esim-link/FeedPreview'
import { airaloP2PreviewEntscheiden, airaloP2PreviewUmgebungLesen } from '@/lib/providers/airalo-link/preview-gate'

export const dynamic = 'force-dynamic'

export default async function AiraloFeedPreviewSeite() {
  const entscheid = airaloP2PreviewEntscheiden(airaloP2PreviewUmgebungLesen())
  if (!entscheid.offen) {
    return <FeedPreviewGeschlossen grund={entscheid.grund} />
  }

  // Standard bleibt Fixture. Ein echter Abruf erfolgt nur über den geschützten POST-Endpunkt
  // nach TL-/Release-Bestätigung. Kein stiller Fixture-Fallback als Echtdaten.
  const [{ airaloP2FeedLesen }, { AIRALO_P2_SYNTHETISCHES_XML }] = await Promise.all([
    import('@/lib/providers/airalo-link/parser'),
    import('@/lib/trips/airalo-p2-link/fixture'),
  ])
  const lesung = airaloP2FeedLesen(AIRALO_P2_SYNTHETISCHES_XML)
  return <FeedPreviewAnsicht lesung={lesung} status="FIXTURE" abrufzeit={null} />
}
