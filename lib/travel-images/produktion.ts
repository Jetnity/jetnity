import 'server-only'

import { PRODUKTIONS_PROJEKT_REF } from '@/lib/account/kontoloeschung-vertrag'
import { budgetBindungPasst, budgetIstDatenbank } from '@/lib/travel-images/budget'
import { providerOpsFlagAn, providerOpsIstProduction } from '@/lib/provider-ops'

// Production-Zielschutz für Unsplash. Kein öffentlicher Weg, kein Schlüssel in der
// Antwort. Der Schalter fehlt, ist ungültig oder nicht eindeutig `true`/`1`: aus.
// Development bleibt an seinem eigenen Origin. Preview schliesst keinen Dienst an.

export type ProduktionsProbeGrund =
  | 'preview'
  | 'nicht-production'
  | 'schalter'
  | 'projekt'
  | 'schluessel'
  | 'dienst'
  | 'budget'

export type ProduktionsProbe =
  | { bereit: false; grund: ProduktionsProbeGrund }
  | { bereit: true }

type Umgebung = Readonly<Record<string, string | undefined>>

/** Genau ein Supabase-Projekt über HTTPS, ohne Port, Nutzer, Pfad, Abfrage oder Fragment. */
export function supabaseProjektOrigin(roh: string | undefined, projekt: string): boolean {
  if (!roh || !/^[a-z0-9]{20}$/.test(projekt)) return false
  let adresse: URL
  try {
    adresse = new URL(roh.trim())
  } catch {
    return false
  }
  if (adresse.protocol !== 'https:') return false
  if (adresse.port !== '') return false
  if (adresse.username !== '' || adresse.password !== '') return false
  if (adresse.pathname !== '/' && adresse.pathname !== '') return false
  if (adresse.search !== '' || adresse.hash !== '') return false
  return adresse.origin === `https://${projekt}.supabase.co`
}

/**
 * Serverseitiger Unsplash-Schlüssel. Leer, zu kurz, mit Leerzeichen oder mit einem
 * anderen Zeichensatz gilt als kein Zugang. Der Wert verlässt diese Funktion nicht.
 */
export function unsplashSchluessel(roh: string | undefined): string | null {
  const wert = roh?.trim()
  if (!wert || !/^[A-Za-z0-9_-]{16,128}$/.test(wert)) return null
  return wert
}

/**
 * Der bestehende Dienst-Schlüssel ist nur dann der Production-Dienst, wenn die
 * unsignierte Nutzlast genau `role=service_role` und das Production-Projekt nennt.
 * Die Signatur wird hier nicht geprüft: ohne JWT-Geheimnis gäbe es sonst einen
 * neuen Schlüssel. Ein anon-Schlüssel oder ein fremdes Projekt ist kein Zugang.
 */
export function dienstFuerProjekt(roh: string | undefined, projekt: string): boolean {
  if (!roh) return false
  const teile = roh.trim().split('.')
  if (teile.length !== 3 || teile.some((teil) => teil.length < 1 || teil.length > 4096 || !/^[A-Za-z0-9_-]+$/.test(teil))) {
    return false
  }
  try {
    const text = Buffer.from(teile[1], 'base64url').toString('utf8')
    const wert: unknown = JSON.parse(text)
    if (!wert || typeof wert !== 'object' || Array.isArray(wert)) return false
    const anspruch = wert as Record<string, unknown>
    return anspruch.iss === 'supabase' && anspruch.role === 'service_role' && anspruch.ref === projekt
  } catch {
    return false
  }
}

/** Tore ausser dem gemeinsamen Budget. Der Zugang kommt vom einzigen Leser des Schlüsselnamens. */
export function unsplashProduktionsTore(umgebung: Umgebung, zugang: string | undefined): boolean {
  return providerOpsIstProduction(umgebung.VERCEL_ENV)
    && providerOpsFlagAn(umgebung.UNSPLASH_PRODUCTION_ENABLED)
    && supabaseProjektOrigin(umgebung.NEXT_PUBLIC_SUPABASE_URL, PRODUKTIONS_PROJEKT_REF)
    && unsplashSchluessel(zugang) !== null
    && dienstFuerProjekt(umgebung.SUPABASE_SERVICE_ROLE_KEY, PRODUKTIONS_PROJEKT_REF)
}

/**
 * Geschützte Probe. Sie ruft keinen Anbieter auf und gibt keinen Schlüssel zurück.
 * Es gibt dafür keine Route. Besucher sehen Bilder erst, wenn alle Tore offen sind.
 */
export function unsplashProduktionsprobe(umgebung: Umgebung, zugang: string | undefined): ProduktionsProbe {
  const umfeld = umgebung.VERCEL_ENV?.trim()
  if (umfeld === 'preview') return { bereit: false, grund: 'preview' }
  if (!providerOpsIstProduction(umfeld)) return { bereit: false, grund: 'nicht-production' }
  if (!providerOpsFlagAn(umgebung.UNSPLASH_PRODUCTION_ENABLED)) return { bereit: false, grund: 'schalter' }
  if (!supabaseProjektOrigin(umgebung.NEXT_PUBLIC_SUPABASE_URL, PRODUKTIONS_PROJEKT_REF)) {
    return { bereit: false, grund: 'projekt' }
  }
  if (!unsplashSchluessel(zugang)) return { bereit: false, grund: 'schluessel' }
  if (!dienstFuerProjekt(umgebung.SUPABASE_SERVICE_ROLE_KEY, PRODUKTIONS_PROJEKT_REF)) {
    return { bereit: false, grund: 'dienst' }
  }
  if (!budgetIstDatenbank() || !budgetBindungPasst({
    umgebung: 'production',
    projekt: PRODUKTIONS_PROJEKT_REF,
    origin: `https://${PRODUKTIONS_PROJEKT_REF}.supabase.co`,
  })) return { bereit: false, grund: 'budget' }
  return { bereit: true }
}
