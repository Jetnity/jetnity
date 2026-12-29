// Preview nur bei Preview-Umgebung, Freigabeschalter und nachgewiesenem Zugriffsschutz.
// Production bleibt geschlossen, auch wenn das Preview-Flag gesetzt ist.

export type AiraloP2PreviewUmgebung = {
  VERCEL_ENV?: string
  NODE_ENV?: string
  AIRALO_P2_PREVIEW?: string
  AIRALO_P2_PREVIEW_SCHUTZ?: string
  AIRALO_P2_FEED_URL?: string
}

export type AiraloP2PreviewEntscheid = {
  offen: boolean
  grund:
    | 'OFFEN'
    | 'PRODUCTION'
    | 'UMGEBUNG'
    | 'FLAG'
    | 'SCHUTZ'
  production: boolean
}

function eingeschaltet(wert: string | undefined): boolean {
  return wert === '1' || wert === 'true'
}

export function airaloP2PreviewProduction(umgebung: AiraloP2PreviewUmgebung): boolean {
  return umgebung.VERCEL_ENV === 'production' || umgebung.NODE_ENV === 'production'
}

export function airaloP2PreviewEntscheiden(umgebung: AiraloP2PreviewUmgebung): AiraloP2PreviewEntscheid {
  if (airaloP2PreviewProduction(umgebung)) {
    return { offen: false, grund: 'PRODUCTION', production: true }
  }
  const previewUmgebung = umgebung.VERCEL_ENV === 'preview'
    || (umgebung.VERCEL_ENV == null && ['development', 'test'].includes(umgebung.NODE_ENV ?? ''))
  if (!previewUmgebung) {
    return { offen: false, grund: 'UMGEBUNG', production: false }
  }
  if (!eingeschaltet(umgebung.AIRALO_P2_PREVIEW)) {
    return { offen: false, grund: 'FLAG', production: false }
  }
  if (umgebung.AIRALO_P2_PREVIEW_SCHUTZ !== 'vercel-sso') {
    return { offen: false, grund: 'SCHUTZ', production: false }
  }
  return { offen: true, grund: 'OFFEN', production: false }
}

export function airaloP2PreviewUmgebungLesen(env: NodeJS.ProcessEnv = process.env): AiraloP2PreviewUmgebung {
  return {
    VERCEL_ENV: env.VERCEL_ENV,
    NODE_ENV: env.NODE_ENV,
    AIRALO_P2_PREVIEW: env.AIRALO_P2_PREVIEW,
    AIRALO_P2_PREVIEW_SCHUTZ: env.AIRALO_P2_PREVIEW_SCHUTZ,
    AIRALO_P2_FEED_URL: env.AIRALO_P2_FEED_URL,
  }
}
