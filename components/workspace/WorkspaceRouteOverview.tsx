'use client'

import { useEffect, useId, useState } from 'react'
import { ArrowUpRight, BedDouble, ChevronRight, MapPin } from 'lucide-react'
import { chronologischeLaeufe, laufUntertitel, ZUORDNUNG_OFFEN } from '@/lib/trips/n12-chronology-1/laeufe'
import { etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { laufUnterkunftLeser, laufUnterkunftText } from '@/lib/trips/reiselinie'
import { auditAbdeckung, auditBereiche, auditBefundStatus } from '@/lib/trips/pruefung-anzeige'
import type { TripAuditReport } from '@/lib/trips/trip-audit-v1/audit'
import {
  ROUTE_HINWEIS_SICHTBAR,
  routeHinweisAktionText,
  routeHinweisEinordnung,
  routeHinweisTagesbezug,
  routeHinweisVergleichsgrundlage,
  routeHinweiseAusBericht,
} from '@/lib/trips/trip-audit-v1/route-hinweise'
import type { AttentionAktion } from '@/lib/trips/attention'
import type { Trip, TripItem } from '@/types/trips'

type HinweisOeffnen = (aktion: AttentionAktion, ausloeser: HTMLElement, fund: string) => void

function RouteHinweis({ finding, reise, onHinweis, rueckkehr }: {
  finding: TripAuditReport['findings'][number]
  reise: Trip
  onHinweis?: HinweisOeffnen
  rueckkehr: boolean
}) {
  const aktionText = routeHinweisAktionText(finding, reise)
  const tagesbezug = routeHinweisTagesbezug(finding, reise)
  const vergleich = routeHinweisVergleichsgrundlage(finding)
  return (
    <li
      data-route-hinweis=""
      data-route-hinweis-rueckkehr={rueckkehr || undefined}
      data-route-hinweis-status={finding.state}
      className="workspace-route-hinweis"
    >
      <p className="workspace-route-hinweis-status">{auditBefundStatus[finding.state]}</p>
      <strong>{finding.title}</strong>
      <p>{finding.detail}</p>
      {tagesbezug ? <p data-route-hinweis-tage="">{tagesbezug}</p> : null}
      {vergleich ? <p>Vergleichsgrundlage: {vergleich}.</p> : null}
      {finding.aktion && onHinweis && aktionText ? (
        <button
          type="button"
          className="text-ink-700"
          data-schritt-rueckkehr="oeffnen"
          onClick={(event) => onHinweis(finding.aktion!, event.currentTarget, finding.id)}
        >
          {aktionText}
        </button>
      ) : null}
    </li>
  )
}

function RouteHinweise({ bericht, reise, onHinweis, rueckkehrFund, weitereOffen = false, onWeitereOffen }: {
  bericht: TripAuditReport
  reise: Trip
  onHinweis?: HinweisOeffnen
  rueckkehrFund?: string
  weitereOffen?: boolean
  onWeitereOffen?: (offen: boolean) => void
}) {
  const sicht = routeHinweiseAusBericht(bericht)
  const weitereVorhanden = sicht.findings.length > ROUTE_HINWEIS_SICHTBAR
  const rueckkehrIndex = rueckkehrFund ? sicht.findings.findIndex((finding) => finding.id === rueckkehrFund) : -1
  const rueckkehrBrauchtMehr = weitereVorhanden && rueckkehrIndex >= ROUTE_HINWEIS_SICHTBAR
  const [offen, setOffen] = useState(weitereOffen || rueckkehrBrauchtMehr)
  const bereichId = useId()
  const listeId = useId()
  const weitereId = useId()
  useEffect(() => {
    if (rueckkehrIndex < ROUTE_HINWEIS_SICHTBAR) return
    setOffen(true)
    onWeitereOffen?.(true)
  }, [rueckkehrIndex, onWeitereOffen])
  const sichtbar = weitereVorhanden ? sicht.findings.slice(0, ROUTE_HINWEIS_SICHTBAR) : sicht.findings
  const weitere = weitereVorhanden ? sicht.findings.slice(ROUTE_HINWEIS_SICHTBAR) : []
  const weitereAnzahl = weitere.length

  return (
    <section className="workspace-route-hinweise" aria-labelledby={bereichId} data-route-hinweise="">
      <h4 id={bereichId}>Verbindungen und Zeitangaben</h4>
      <p className="workspace-route-hinweise-einordnung">{routeHinweisEinordnung(sicht)}</p>
      {bericht.limitReasons.length > 0 || bericht.omittedFindings > 0 ? (
        <p className="workspace-route-hinweise-grenze">
          Begrenzte Auswertung.
          {bericht.omittedFindings > 0 ? ` ${bericht.omittedFindings} weitere Befunde sind wegen der Berichtsgrenze nicht enthalten.` : ''}
          {' '}Nicht ausgewertete Angaben bleiben unbekannt. Höchstens {bericht.limits.findings} Befunde werden angezeigt.
        </p>
      ) : null}
      <ul className="workspace-route-hinweise-bereiche">
        {sicht.sections.map((section) => (
          <li key={section.domain} data-route-hinweis-bereich={section.domain}>
            <strong>{auditBereiche[section.domain]}</strong>
            <span>{auditAbdeckung[section.coverage]}</span>
            <p>{section.detail}</p>
          </li>
        ))}
        {sicht.fehlendeBereiche.map((domain) => (
          <li key={domain} data-route-hinweis-bereich={domain} data-route-hinweis-bereich-fehlt="">
            <strong>{auditBereiche[domain]}</strong>
            <span>In diesem Bericht nicht enthalten</span>
            <p>Dieser Bereich wurde in der vorliegenden Prüfung nicht ausgewiesen. Daraus folgt kein positives Urteil.</p>
          </li>
        ))}
      </ul>
      {sicht.findings.length === 0 ? (
        <p className="workspace-route-hinweise-leer">
          Keine Einzelhinweise zu Verbindungen oder Zeitangaben ausgegeben. Beachte die Auswertbarkeit der Bereiche.
        </p>
      ) : (
        <>
          <ul id={listeId} className="workspace-route-hinweise-liste">
            {sichtbar.map((finding) => (
              <RouteHinweis
                key={finding.id}
                finding={finding}
                reise={reise}
                onHinweis={onHinweis}
                rueckkehr={finding.id === rueckkehrFund}
              />
            ))}
          </ul>
          {weitereVorhanden ? (
            <>
              <button
                type="button"
                className="workspace-route-hinweise-weitere"
                aria-expanded={offen}
                aria-controls={weitereId}
                onClick={() => {
                  const naechster = !offen
                  setOffen(naechster)
                  onWeitereOffen?.(naechster)
                }}
              >
                {offen
                  ? 'Weniger Hinweise anzeigen'
                  : `${weitereAnzahl === 1 ? '1 weiteren Hinweis' : `${weitereAnzahl} weitere Hinweise`} anzeigen`}
              </button>
              <ul id={weitereId} className="workspace-route-hinweise-liste" hidden={!offen}>
                {offen ? weitere.map((finding) => (
                  <RouteHinweis
                    key={finding.id}
                    finding={finding}
                    reise={reise}
                    onHinweis={onHinweis}
                    rueckkehr={finding.id === rueckkehrFund}
                  />
                )) : null}
              </ul>
            </>
          ) : null}
        </>
      )}
    </section>
  )
}

/** Compact entry to the existing day plan. No inferred stays or transport. */
export default function WorkspaceRouteOverview({ reise, ungeplantePunkte, onRoute, bericht, onHinweis, rueckkehrFund, weitereOffen, onWeitereOffen }: {
  reise: Trip
  ungeplantePunkte?: readonly TripItem[]
  onRoute: (tagId?: string) => void
  bericht?: TripAuditReport
  onHinweis?: HinweisOeffnen
  rueckkehrFund?: string
  weitereOffen?: boolean
  onWeitereOffen?: (offen: boolean) => void
}) {
  const chronologie = chronologischeLaeufe(reise)
  const unterkunft = laufUnterkunftLeser(reise, ungeplantePunkte)
  const ohneTage = [...reise.stages]
    .filter((etappe) => !reise.days.some((tag) => tag.stageId === etappe.id))
    .sort((a, b) => a.position - b.position)
  const tageOhneZiel = reise.days.some((tag) => !tag.stageId)
  return (
    <section className="workspace-route-overview" aria-label="Deine Route">
      <header><div><h3>Deine Route</h3><p>Wo du an welchen Tagen bist</p></div>
        <button type="button" onClick={() => onRoute()}>Reiseplan öffnen<ArrowUpRight aria-hidden="true" /></button>
      </header>
      {!chronologie.gueltig ? <p className="workspace-route-empty">Die gespeicherte Tagesfolge ist nicht eindeutig. Öffne den Reiseplan, um die Zuordnung zu prüfen.</p>
        : chronologie.laeufe.length === 0 ? <p className="workspace-route-empty">Noch keine Reisetage angelegt.</p>
          : <ol>{chronologie.laeufe.map((lauf) => {
            const stand = unterkunft(lauf)
            return (
              <li key={lauf.schluessel} data-route-run={lauf.schluessel}>
                <button type="button" onClick={() => onRoute(lauf.tage[0].id)}>
                  <span className="workspace-route-marker" aria-hidden="true"><MapPin /></span>
                  <span className="workspace-route-copy"><strong>{!lauf.istNutzerziel && lauf.tage.length === 1 && lauf.tage[0].title ? lauf.tage[0].title : lauf.name}</strong>
                    <small>{etappenZeitraumAnzeigen(lauf.tage[0].dayDate, lauf.tage.at(-1)?.dayDate) ?? 'Datum noch offen'}</small>
                    {laufUntertitel(lauf) ? <small>{laufUntertitel(lauf)}</small> : null}
                    {stand ? (
                      <small className="workspace-route-stay" data-route-unterkunft={stand.offen === 0 ? 'abgedeckt' : 'offen'}>
                        <BedDouble aria-hidden="true" />{laufUnterkunftText(stand)}
                      </small>
                    ) : null}
                  </span><ChevronRight aria-hidden="true" />
                </button>
              </li>
            )
          })}</ol>}
      {chronologie.gueltig && ohneTage.length > 0 ? (
        <p className="workspace-route-ohne-tage">
          Noch ohne Tage: {ohneTage.map((etappe) => etappe.name).join(', ')}. Unter «Reise ändern» legst du fest, wie lange du wo bleibst.
          {tageOhneZiel ? ` Bis dahin stehen deine Reisetage unter «${ZUORDNUNG_OFFEN}».` : null}
        </p>
      ) : null}
      {bericht ? <RouteHinweise bericht={bericht} reise={reise} onHinweis={onHinweis} rueckkehrFund={rueckkehrFund} weitereOffen={weitereOffen} onWeitereOffen={onWeitereOffen} /> : null}
    </section>
  )
}
