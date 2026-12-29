import { airaloP2PreisText, type AiraloP2FeedLesung } from '@/lib/providers/airalo-link/parser'
import { AIRALO_P2_FEED_HILFE } from '@/lib/providers/airalo-link/quelle'

export function FeedPreviewGeschlossen({ grund }: { grund: string }) {
  return (
    <main
      className="airalo-p2 grid min-w-0 gap-3"
      data-airalo-p2-preview="geschlossen"
      data-airalo-p2-grund={grund}
      style={{ minHeight: '100vh', background: 'rgb(var(--background))', overflowWrap: 'anywhere', padding: '1rem' }}
    >
      <h1 className="text-xl font-semibold">Airalo-Feed-Preview geschlossen</h1>
      <p className="airalo-p2-meta">Dieser Zugang ist nicht öffentlich. Ohne Preview-Umgebung, Freigabeschalter und Zugriffsschutz bleibt die Ansicht geschlossen.</p>
    </main>
  )
}

export function FeedPreviewAnsicht({
  lesung,
  status,
  abrufzeit,
  synthetisch = false,
}: {
  synthetisch?: boolean
  lesung: AiraloP2FeedLesung | Awaited<ReturnType<typeof import('@/lib/providers/airalo-link/snapshot').snapshotLesen>>['lesung']
  status: 'FIXTURE' | 'SNAPSHOT'
  abrufzeit: string | null
}) {
  return (
    <main
      className="airalo-p2 grid min-w-0 gap-4"
      data-airalo-p2-preview={status}
      data-airalo-p2-aktualitaet={lesung.aktualitaet}
      style={{ minHeight: '100vh', background: 'rgb(var(--background))', overflowWrap: 'anywhere', padding: '1rem' }}
    >
      <h1 className="text-xl font-semibold">Airalo-Feed-Preview</h1>
      <p className="airalo-p2-meta" data-airalo-p2-status="">Datenstatus: {status}{synthetisch ? ' (synthetisch)' : ''}. Keine Affiliate-Weiterleitung und keine Buchung in diesem Harness.</p>
      <p className="airalo-p2-meta">Quelle: {AIRALO_P2_FEED_HILFE}</p>
      <p className="airalo-p2-meta" data-airalo-p2-quelldatum="">Quelldatum: {lesung.quelldatum ?? 'nicht bestätigt'}</p>
      <p className="airalo-p2-meta" data-airalo-p2-abrufzeit="">Abrufzeitpunkt: {abrufzeit ?? 'kein Abruf'}</p>
      <p className="airalo-p2-meta" data-airalo-p2-frische="">{lesung.aktualitaet === 'bestaetigt' ? 'Aktualität bestätigt' : 'Aktualität nicht bestätigt'}</p>
      <p className="airalo-p2-meta">Diagnose: {lesung.diagnose}. Verworfen: {lesung.verworfen}.</p>
      {'verworfenDetails' in lesung && lesung.verworfenDetails.length > 0 ? (
        <p className="airalo-p2-meta" data-airalo-p2-verworfen="">
          Verworfene Sätze: {lesung.verworfenDetails.map((eintrag) => `${eintrag.grund} ${eintrag.anzahl}`).join(', ')}
        </p>
      ) : null}
      <p className="airalo-p2-meta">Länder und Regionen stehen in den dokumentierten Feedfeldern nicht. Es wird kein Land geraten.</p>
      <div className="airalo-p2-liste">
        {lesung.angebote.map((angebot) => {
          const regulaer = airaloP2PreisText(angebot.regulaer)
          const aktion = angebot.aktion ? airaloP2PreisText(angebot.aktion) : null
          return (
            <article key={angebot.id} className="airalo-p2-karte grid gap-2" data-airalo-p2-angebot={angebot.id}>
              <h2 className="text-base font-semibold">{angebot.titel}</h2>
              <p data-airalo-p2-marke="">{angebot.marke}</p>
              {angebot.netzbetreiber ? <p data-airalo-p2-netz="">{angebot.netzbetreiber}</p> : null}
              <p data-airalo-p2-daten="">
                {angebot.daten.art === 'volumen'
                  ? `${angebot.daten.wert} ${angebot.daten.einheit}`
                  : angebot.daten.art === 'unlimited'
                    ? 'Unbegrenzt'
                    : 'Datenvolumen unbekannt'}
              </p>
              <p data-airalo-p2-dauer="">{angebot.gueltigkeitTage ? `${angebot.gueltigkeitTage} Tage` : 'Gültigkeit unbekannt'}</p>
              <p data-airalo-p2-land="">Land: nicht dokumentiert</p>
              {regulaer ? <p data-airalo-p2-preis="" data-airalo-p2-waehrung={angebot.regulaer.waehrung}>Regulär: {regulaer}</p> : null}
              {aktion ? (
                <p data-airalo-p2-aktion="" data-airalo-p2-aktionsstatus={angebot.aktionsendeStatus}>
                  Aktion: {aktion}
                  {angebot.aktionsbeginn ? ' · Beginn ' + angebot.aktionsbeginn : ''}
                  {angebot.aktionsende ? ' · Ende ' + angebot.aktionsende : ''}
                  {angebot.aktionsendeStatus === 'geplant' ? ' · noch nicht begonnen' : ''}
                  {angebot.aktionsendeStatus === 'unbekannt' ? ' · Aktionsende unbekannt' : ''}
                  {angebot.aktionsendeStatus === 'abgelaufen' ? ' · abgelaufen' : ''}
                  {angebot.aktionsendeStatus === 'ungueltig' ? ' · Aktionsdatum ungültig' : ''}
                  {angebot.aktionAlsKaufpreis ? ' · derzeit als Aktionspreis belegt' : ' · nicht als aktueller Kaufpreis dargestellt'}
                </p>
              ) : null}
              <p data-airalo-p2-verfuegbar="">{angebot.verfuegbarkeit}</p>
            </article>
          )
        })}
      </div>
    </main>
  )
}
