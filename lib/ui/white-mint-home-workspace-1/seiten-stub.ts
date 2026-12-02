import type { seitenfotos as echteSeitenfotos } from '@/lib/travel-images/seiten'

/** This browser fixture replaces only the server-side photo lookup (server-only, database, network). Without photos the
 * pages render their illustration fallback, exactly as in production without an Unsplash connection. */
export const seitenfotos: typeof echteSeitenfotos = async () => new Map()
