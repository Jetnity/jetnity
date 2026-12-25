'use client'

import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import { ArrowDown, ArrowLeft, BedDouble, CarFront, Plane, Route, Ticket } from 'lucide-react'

import DiscoverCarsMietwagen from '@/components/trips/rental/DiscoverCarsMietwagen'
import { Ladeplatzhalter } from '@/components/ui/ladeplatzhalter'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import type { WorkspaceRueckkehr } from '@/lib/trips/detail'
import { hotelKontextVersion } from '@/lib/trips/hotel-suchkontext'
import { organisierenBestand } from '@/lib/trips/organisieren/bestand'
import { offenInReise, offenSatz } from '@/lib/trips/organisieren/offen'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import { reiseTitelAnzeigen } from '@/lib/trips/reisetitel'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
import type { Trip, TripItem } from '@/types/trips'
import Aktivitaeten from './Aktivitaeten'
import Flugsuche from './Flugsuche'
import Hotelsuche from './Hotelsuche'
import OrganisierenBestand from './OrganisierenBestand'
import { EintragenKontext } from './OrganisierenKontext'
import { SuchbereichKontext } from './SuchbereichKontext'

const OmioImReiseplan = dynamic(() => import('./omio/OmioImReiseplan'), {
  ssr: false,
  loading: () => <Ladeplatzhalter sichtbar zeilen={1} status="Verbindungssuche wird geladen …" />,
})

const LEER: Record<Suchkategorie, string> = {
  fluege: 'Noch keine Flüge in dieser Reise gespeichert.',
  unterkunft: 'Noch keine Unterkunft in dieser Reise gespeichert.',
  aktivitaeten: 'Noch keine Aktivitäten in dieser Reise gespeichert.',
  mietwagen: 'Noch kein Mietwagen in dieser Reise gespeichert.',
  verbindungen: 'Noch keine Verbindungen in dieser Reise gespeichert.',
}

const TABS = [
  { key: 'fluege', label: 'Flüge', icon: Plane },
  { key: 'unterkunft', label: 'Unterkunft', icon: BedDouble },
  { key: 'aktivitaeten', label: 'Aktivitäten', icon: Ticket },
  { key: 'mietwagen', label: 'Mietwagen', icon: CarFront },
  { key: 'verbindungen', label: 'Verbindungen', icon: Route },
] as const satisfies readonly { key: Suchkategorie; label: string; icon: typeof Plane }[]

/**
 * Organisieren (DESIGN_SYSTEM.md 6.15). Jede Kategorie liest sich gleich: die Suche steht zuoberst,
 * «Das hast du schon» folgt danach, dann die Angebote und zuletzt der Weg, etwas selbst einzutragen.
 */
export default function Organisieren({
  reise,
  tab,
  kategorieWaehlen,
  partnerAktivitaeten,
  etappeId,
  hotelOrtKey,
  kanteId,
  rueckkehr,
  ohneTag,
  onItem,
  onEintragen,
}: {
  reise: Trip
  tab: Suchkategorie
  kategorieWaehlen: (kategorie: Suchkategorie) => void
  etappeId?: string
  hotelOrtKey?: string
  kanteId?: string
  /** Zurück dorthin, woher man kam. Ohne Herkunft gibt es keinen Knopf; die Bereichsleiste bleibt der Weg. */
  rueckkehr?: WorkspaceRueckkehr | null
  partnerAktivitaeten?: ReactNode
  /** Separat geladene ungeplante Punkte; ohne Angabe die der Reise. */
  ohneTag?: readonly TripItem[]
  onItem?: (itemId: string) => void
  /** Öffnet den Reiseplan mit einem vorbereiteten Eintrag. */
  onEintragen?: (vorgabe: EintragVorgabe) => void
}) {
  const uid = useId()
  const ungeplant = ohneTag ?? reise.ohneTag
  const bestand = useMemo(
    () => Object.fromEntries(TABS.map((t) => [t.key, organisierenBestand(reise, ungeplant, t.key)])) as Record<Suchkategorie, ReturnType<typeof organisierenBestand>>,
    [reise, ungeplant],
  )
  const offen = useMemo(() => offenInReise(reise, ungeplant, heutigesDatum()), [reise, ungeplant])

  // Resume a category's existing search. Only an explicit route/destination
  // request changes its entry context; ordinary tab navigation supplies none.
  const eingang = JSON.stringify([tab, etappeId, hotelOrtKey, kanteId])
  const [sitzung, setSitzung] = useState(() => ({
    eingang,
    besucht: [tab] as Suchkategorie[],
    hotel: { etappeId: tab === 'unterkunft' ? etappeId : undefined, ort: tab === 'unterkunft' ? hotelOrtKey : undefined },
    aktivitaeten: tab === 'aktivitaeten' ? etappeId : undefined,
    verbindungen: tab === 'verbindungen' ? kanteId : undefined,
  }))
  if (sitzung.eingang !== eingang) {
    setSitzung({
      ...sitzung, eingang,
      besucht: sitzung.besucht.includes(tab) ? sitzung.besucht : [...sitzung.besucht, tab],
      hotel: tab === 'unterkunft' && (etappeId || hotelOrtKey) ? { etappeId, ort: hotelOrtKey } : sitzung.hotel,
      aktivitaeten: tab === 'aktivitaeten' && etappeId ? etappeId : sitzung.aktivitaeten,
      verbindungen: tab === 'verbindungen' && kanteId ? kanteId : sitzung.verbindungen,
    })
  }

  // Beim Reiterwechsel nicht die alte, auf Mobile oft tiefe Suchposition übernehmen.
  const kategorieSprung = useRef(false)
  useLayoutEffect(() => {
    if (!kategorieSprung.current) return
    kategorieSprung.current = false
    const leiste = document.getElementById(uid + '-tabs')
    if (!leiste) return
    const kopf = document.querySelector('header')
    const kopfHoehe = kopf instanceof HTMLElement && ['sticky', 'fixed'].includes(getComputedStyle(kopf).position)
      ? kopf.getBoundingClientRect().height : 0
    const oben = leiste.getBoundingClientRect().top + window.scrollY - kopfHoehe - 12
    if (oben < window.scrollY) window.scrollTo({ top: Math.max(0, oben), behavior: 'instant' })
    document.querySelector(`[data-organisieren-suche="${tab}"] .sl`)?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [tab, uid])

  function wechsle(k: Suchkategorie, tastatur = false) {
    if (k === tab) return
    kategorieSprung.current = !tastatur
    kategorieWaehlen(k)
  }
  function taste(e: KeyboardEvent, index: number) {
    const letzter = TABS.length - 1
    const ziel = e.key === 'ArrowRight' ? (index + 1) % TABS.length
      : e.key === 'ArrowLeft' ? (index + letzter) % TABS.length
        : e.key === 'Home' ? 0 : e.key === 'End' ? letzter : null
    if (ziel === null) return
    e.preventDefault()
    wechsle(TABS[ziel]!.key, true)
    document.getElementById(uid + '-' + TABS[ziel]!.key)?.focus()
  }

  return (
    <EintragenKontext.Provider value={onEintragen ?? null}>
      <section
        className="org-workspace mt-3 min-w-0"
        data-workspace-modus="organisieren"
        data-workspace-organisieren="premium-c"
        aria-labelledby="workspace-organisieren-titel"
      >
        <h2 id="workspace-organisieren-titel" data-workspace-modus-heading tabIndex={-1} className="sr-only">
          {reiseTitelAnzeigen(reise) || 'Deine Reise'} organisieren
        </h2>
        {rueckkehr ? (
          <button type="button" onClick={rueckkehr.ausfuehren} data-organisieren-rueckkehr=""
            className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {rueckkehr.label}
          </button>
        ) : null}
        <div className="org-reiter-rahmen">
          <div className="org-reiter" role="tablist" id={uid + '-tabs'} aria-label="Reisekategorien">
            {TABS.map((t, i) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                id={uid + '-' + t.key}
                aria-selected={tab === t.key}
                aria-controls={uid + '-panel-' + t.key}
                tabIndex={tab === t.key ? 0 : -1}
                onKeyDown={(e) => taste(e, i)}
                onClick={() => wechsle(t.key)}
              >
                <t.icon aria-hidden="true" />
                {t.label}
              </button>
            ))}
          </div>
        </div>
        {TABS.filter((t) => sitzung.besucht.includes(t.key) || t.key === tab).map((t) => {
          const satz = offenSatz(reise, t.key, offen, bestand[t.key].length)
          return (
            <SuchbereichKontext.Provider key={t.key} value={tab === t.key}>
              <div id={uid + '-panel-' + t.key} role="tabpanel" aria-labelledby={uid + '-' + t.key}
                hidden={tab !== t.key} inert={tab !== t.key} data-suchbereich={t.key}>
                <div className="grid min-w-0 gap-6 pt-4 sm:gap-8 sm:pt-5">
                  {bestand[t.key].length > 0 ? (
                    <button type="button" className="org-bestand-sprung inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-foreground" onClick={() => {
                      const ziel = document.getElementById(uid + '-bestand-' + t.key)
                      ziel?.focus({ preventScroll: true })
                      ziel?.scrollIntoView({ block: 'start' })
                    }}>
                      {bestand[t.key].length} {bestand[t.key].length === 1 ? 'Eintrag' : 'Einträge'} in deiner Reise <ArrowDown size={16} aria-hidden="true" />
                    </button>
                  ) : null}
                  <div data-organisieren-suche={t.key} className="grid min-w-0 gap-10 sm:gap-12">
                    {t.key === 'fluege' && <Flugsuche reise={reise} offen={offen} satz={satz} />}
                    {t.key === 'unterkunft' && (
                      <Hotelsuche
                        key={hotelKontextVersion(reise) + ':' + (sitzung.hotel.ort ?? '')}
                        reise={reise}
                        offen={offen}
                        satz={satz}
                        startId={sitzung.hotel.etappeId}
                        startOrt={sitzung.hotel.ort}
                      />
                    )}
                    {t.key === 'aktivitaeten' && <Aktivitaeten key={sitzung.aktivitaeten} reise={reise} satz={satz} startId={sitzung.aktivitaeten} partner={partnerAktivitaeten} />}
                    {t.key === 'verbindungen' && <OmioImReiseplan key={sitzung.verbindungen} reise={reise} offen={offen} satz={satz} kanteId={sitzung.verbindungen} />}
                    {t.key === 'mietwagen' && <DiscoverCarsMietwagen reise={reise} satz={satz} />}
                  </div>
                  <div id={uid + '-bestand-' + t.key} className="org-bestand-anker" tabIndex={-1}>
                    {bestand[t.key].length > 0
                      ? <OrganisierenBestand kategorie={t.key} eintraege={bestand[t.key]} onItem={onItem} />
                      : <section className="min-w-0" data-organisieren-bestand={t.key} aria-label="Gespeicherte Reiseleistungen">
                          <h3 className="text-title text-foreground">Das hast du schon</h3>
                          <p className="mt-2 break-words text-body text-muted-foreground">{LEER[t.key]}</p>
                        </section>}
                  </div>
                </div>
              </div>
            </SuchbereichKontext.Provider>
          )
        })}
      </section>
    </EintragenKontext.Provider>
  )
}
