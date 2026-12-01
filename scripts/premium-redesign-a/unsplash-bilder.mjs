// scripts/premium-redesign-a/unsplash-bilder.mjs
//
// Seit #1326 gibt es genau eine Bildquelle: Fotos von Unsplash oder das neutrale Jetnity-Motiv. Die Prüfskripte dieses
// Ordners laufen gegen den Prüfstand `scripts/unsplash-ortsbilder/` (echter Production-Build mit erfundener Unsplash-Antwort
// und Loopback-Ortstabelle, siehe dessen README). Die Bilddatei hinter `images.unsplash.com` ist ein erkennbar künstliches
// Testbild (kein echter Ort), das im Browser umgeleitet wird: es gibt keinen echten Schlüssel und keine externe Anfrage.

import { testbild } from '../unsplash-ortsbilder/testbild.mjs'

export const UNSPLASH_BILDER = 'https://images.unsplash.com/**'

/** Das Testbild «himmel» als JPEG (im Browser gezeichnet, nicht im Repository). */
export function testbildLaden(browser) {
  return testbild(browser)
}

/** Beantwortet jede Anfrage an `images.unsplash.com` mit dem Testbild. */
export async function unsplashBilderUmleiten(kontextOderSeite, daten) {
  await kontextOderSeite.route(UNSPLASH_BILDER, (route) => route.fulfill({ status: 200, contentType: 'image/jpeg', body: daten }))
}
