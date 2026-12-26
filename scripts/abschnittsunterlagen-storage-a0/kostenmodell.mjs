/**
 * Synthetisches Kosten- und Grenzenmodell. CHF 0. Keine Preisabfrage.
 * Live-Kontingente bleiben BLOCKED, wie im Vertrag vom 23.12.2026.
 */

export const KOSTEN_JETZT_CHF = 0

export const SZENARIEN = [
  { name: 'klein', dateienJeReise: 4, mittlereGroesseMiB: 0.4, reisen: 100 },
  { name: 'mittel', dateienJeReise: 12, mittlereGroesseMiB: 1.0, reisen: 1000 },
  { name: 'hoch', dateienJeReise: 20, mittlereGroesseMiB: 4.0, reisen: 1000 },
]

export const VORGESCHLAGENE_GRENZEN = {
  maxDateigroesseBytes: 10 * 1024 * 1024,
  maxDokumenteJePlanpunkt: 20,
  maxAnzeigename: 180,
  maxDokumenteJeReiseVorschlag: 80,
  maxBytesJeKontoVorschlag: 250 * 1024 * 1024,
  verwaisteReservierungStundenVorschlag: 24,
  entscheidOffenTageVorschlag: 30,
}

export function speicherbedarfMiB(szenario) {
  return szenario.dateienJeReise * szenario.mittlereGroesseMiB * szenario.reisen
}

export function kostenmodell() {
  return {
    jetztChf: KOSTEN_JETZT_CHF,
    ressourcenbuchung: false,
    liveKontingent: 'BLOCKED',
    livePreis: 'BLOCKED',
    szenarien: SZENARIEN.map((szenario) => ({
      ...szenario,
      speicherbedarfMiB: speicherbedarfMiB(szenario),
    })),
    vorgeschlageneGrenzen: VORGESCHLAGENE_GRENZEN,
    hinweis: 'Szenarien sind Rechenbeispiele, keine Kontingent- oder Preisbehauptung.',
  }
}
