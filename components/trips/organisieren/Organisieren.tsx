'use client'

import { ExterneAngeboteHinweis } from '@/components/trips/LeistungsStatus'

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type KeyboardEvent } from 'react'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import Reisefoto from './Reisefoto'
import OrganisierenBestand, { bestandText } from './OrganisierenBestand'
import { organisierenBestand } from '@/lib/trips/organisieren/bestand'
import { StadtbildNachweis } from './Stadtbild'
import Link from 'next/link'
import { providerZurReiseplanUrl } from '@/lib/trips/provider-rueckkehr'
import {
  Plane,
  BedDouble,
  Ticket,
  CarFront,
  Route,
  ArrowDown,
  ArrowUpRight,
} from 'lucide-react'
import { hotelDaten } from '@/lib/trips/organisieren/katalog'
import { etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { landName } from '@/lib/country/darstellung'
import type { Trip, TripItem, TripStage } from '@/types/trips'
import Flugsuche from './Flugsuche'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
import Hotelsuche from './Hotelsuche'
import { SuchbereichKontext } from './SuchbereichKontext'
import { hotelKontextVersion } from '@/lib/trips/hotel-suchkontext'
import Aktivitaeten from './Aktivitaeten'
import dynamic from 'next/dynamic'
import { Ladeplatzhalter } from '@/components/ui/ladeplatzhalter'
import { titelFolgtDemErstenZiel } from '@/lib/places/titel-name'
import DiscoverCarsMietwagen from '@/components/trips/rental/DiscoverCarsMietwagen'

const OmioImReiseplan = dynamic(() => import('./omio/OmioImReiseplan'), {
  ssr: false,
  loading: () => <Ladeplatzhalter sichtbar zeilen={1} status="Verbindungssuche wird geladen …" className="org-form" />,
})

const tabs = [
  { key: 'fluege', label: 'Flüge', icon: Plane },
  { key: 'unterkunft', label: 'Unterkunft', icon: BedDouble },
  { key: 'aktivitaeten', label: 'Aktivitäten', icon: Ticket },
  { key: 'mietwagen', label: 'Mietwagen', icon: CarFront },
  { key: 'verbindungen', label: 'Verbindungen', icon: Route },
] as const

const SUCHTITEL: Record<Suchkategorie, string> = {
  fluege: 'Flüge suchen',
  unterkunft: 'Unterkünfte suchen',
  aktivitaeten: 'Aktivitäten suchen',
  mietwagen: 'Mietwagen suchen',
  verbindungen: 'Verbindungen suchen',
}

const LEER: Record<Suchkategorie, string> = {
  fluege: 'Noch keine Flüge in dieser Reise gespeichert.',
  unterkunft: 'Noch keine Unterkunft in dieser Reise gespeichert.',
  aktivitaeten: 'Noch keine Aktivitäten in dieser Reise gespeichert.',
  mietwagen: 'Noch kein Mietwagen in dieser Reise gespeichert.',
  verbindungen: 'Noch keine Verbindungen in dieser Reise gespeichert.',
}

function Etappenkarten({ reise, waehlen }: { reise: Trip; waehlen: (s: TripStage) => void }) {
  if (!reise.stages.length)
    return (
      <p className="org-empty">
        Füge deiner Reise ein Ziel hinzu, um Unterkünfte und Aktivitäten zu entdecken.
      </p>
    )
  return (
    <section className="org-results">
      <div className="org-sectionhead">
        <div>
          <h2>Deine Etappen</h2>
          <p>Unterkünfte für einen Aufenthalt entdecken.</p>
        </div>
        <small>
          {reise.stages.length} {reise.stages.length === 1 ? 'Reiseziel' : 'Reiseziele'}
        </small>
      </div>
      <div className="org-stages">
        {reise.stages.map((s) => {
          const daten = hotelDaten(reise, s)
          return (
            <div key={s.id} className="org-stage-huelle">
            <button
              type="button"
              className="org-stage"
              onClick={() => waehlen(s)}
              aria-label={'Unterkünfte in ' + gespeicherteEtappeAnzeigen(s) + ' suchen'}
            >
              <span className="org-stagebild"><Reisefoto ziel={s} breite={400} hoehe={158} /></span>
              <span className="org-stagecaption">
                <small>{etappenZeitraumAnzeigen(daten.anreise, daten.abreise) ?? 'Zeitraum offen'}</small>
                <b>{gespeicherteEtappeAnzeigen(s)}</b>
              </span>
              <span className="org-circle">
                <ArrowUpRight size={15} />
              </span>
            </button>
            <StadtbildNachweis ziel={s} />
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default function Organisieren({
  reise,
  tab,
  kategorieWaehlen,
  partnerAktivitaeten,
  etappeId,
  hotelOrtKey,
  kanteId,
  rueckkehrTagId,
  ohneTag,
  onItem,
}: {
  reise: Trip
  tab: Suchkategorie
  kategorieWaehlen: (kategorie: Suchkategorie, etappeId?: string) => void
  etappeId?: string
  hotelOrtKey?: string
  kanteId?: string
  rueckkehrTagId?: string
  partnerAktivitaeten?: ReactNode
  /** Separat geladene ungeplante Punkte; ohne Angabe die der Reise. */
  ohneTag?: readonly TripItem[]
  onItem?: (itemId: string) => void
}) {
  const uid = useId()
  const ungeplant = ohneTag ?? reise.ohneTag
  const bestand = useMemo(
    () => Object.fromEntries(tabs.map((t) => [t.key, organisierenBestand(reise, ungeplant, t.key)])) as Record<Suchkategorie, ReturnType<typeof organisierenBestand>>,
    [reise, ungeplant],
  )
  useEffect(() => {
    const leiste = document.getElementById(uid + '-tabs')
    const knopf = document.getElementById(uid + '-' + tab)
    if (!leiste || !knopf || leiste.scrollWidth <= leiste.clientWidth) return
    const links = knopf.offsetLeft - 4
    const rechts = knopf.offsetLeft + knopf.offsetWidth + 4
    if (links < leiste.scrollLeft) leiste.scrollLeft = links
    else if (rechts > leiste.scrollLeft + leiste.clientWidth) leiste.scrollLeft = rechts - leiste.clientWidth
  }, [tab, uid])
  const [auswahlVersion, setAuswahlVersion] = useState(0)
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
  const einstieg = reise.stages.find(s => s.id === sitzung.hotel.etappeId)
  // Beim Reiterwechsel nicht die alte, auf Mobile oft tiefe Suchposition übernehmen.
  const kategorieSprung = useRef(false)
  useLayoutEffect(() => {
    if (kategorieSprung.current) {
      kategorieSprung.current = false
      const leiste = document.getElementById(uid + '-tabs')
      if (leiste) {
        const kopf = document.querySelector('header')
        const kopfHoehe = kopf instanceof HTMLElement && ['sticky', 'fixed'].includes(getComputedStyle(kopf).position)
          ? kopf.getBoundingClientRect().height : 0
        const oben = leiste.getBoundingClientRect().top + window.scrollY - kopfHoehe - 12
        window.scrollTo({ top: Math.max(0, oben), behavior: 'instant' })
      }
    }
  }, [tab, uid])
  const erste = reise.stages[0]
  const land = erste?.countryCode
  const landTitel = land && reise.stages.every((s) => s.countryCode === land) ? landName(land, 'de') : null
  const titel =
    landTitel && erste && titelFolgtDemErstenZiel(reise.title, erste)
      ? landTitel
      : reise.title || landTitel || (erste ? gespeicherteEtappeAnzeigen(erste) : '') || 'Deine Reise'
  const etappen = (
    <Etappenkarten
      reise={reise}
      waehlen={(s) => {
        setAuswahlVersion(v => v + 1)
        kategorieWaehlen('unterkunft', s.id)
        document.getElementById(uid + '-tabs')?.scrollIntoView({ block: 'nearest' })
      }}
    />
  )
  function wechsle(k: Suchkategorie, tastatur = false) {
    if (k !== tab) {
      kategorieSprung.current = !tastatur
      kategorieWaehlen(k)
    }
  }
  function taste(e: KeyboardEvent, index: number) {
    const ziel =
      e.key === 'ArrowRight'
        ? (index + 1) % 5
        : e.key === 'ArrowLeft'
          ? (index + 4) % 5
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? 4
              : null
    if (ziel !== null) {
      e.preventDefault()
      wechsle(tabs[ziel]!.key, true)
      document.getElementById(uid + '-' + tabs[ziel]!.key)?.focus()
    }
  }
  return (
    <section
      className="org-workspace"
      data-workspace-modus="organisieren"
      data-workspace-organisieren="premium-c"
      aria-labelledby="workspace-organisieren-titel"
    >
      <div className="org-wrap org-intro">
        <h2 id="workspace-organisieren-titel" data-workspace-modus-heading tabIndex={-1} className="sr-only">
          {titel} organisieren
        </h2>
        <a href={providerZurReiseplanUrl(reise, rueckkehrTagId)} className="org-rueckkehr" data-provider-rueckkehr="plan">Zurück zu meinem Reiseplan</a>
      </div>
      <div className="org-wrap org-body">
        <div className="org-tabs" role="tablist" id={uid + '-tabs'} aria-label="Reisekategorien">
          {tabs.map((t, i) => (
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
              <t.icon />
              {t.label}
            </button>
          ))}
        </div>
        {tabs.filter(t => sitzung.besucht.includes(t.key) || t.key === tab).map(t => (
        <SuchbereichKontext.Provider key={t.key} value={tab === t.key}>
        <div id={uid + '-panel-' + t.key} role="tabpanel" aria-labelledby={uid + '-' + t.key}
          hidden={tab !== t.key} inert={tab !== t.key} data-suchbereich={t.key}>
          {bestand[t.key].length > 0 && (
            <button type="button" className="org-bestand-sprung" onClick={() => {
              const ziel = document.getElementById(uid + '-bestand-' + t.key)
              ziel?.focus({ preventScroll: true })
              ziel?.scrollIntoView({ block: 'start' })
            }}>
              {bestandText(t.key, bestand[t.key].length)} <ArrowDown size={16} aria-hidden="true" />
            </button>
          )}
          <section aria-label={SUCHTITEL[t.key]} data-organisieren-angebote={t.key}>
            <div data-organisieren-suche={t.key} className="min-w-0">
              {t.key === 'fluege' && <Flugsuche reise={reise} etappen={etappen} />}
              {t.key === 'unterkunft' && (
                <Hotelsuche
                  key={hotelKontextVersion(reise) + ':' + (sitzung.hotel.ort ?? '')}
                  reise={reise}
                  start={einstieg ?? erste}
                  startOrt={sitzung.hotel.ort}
                  auswahlVersion={auswahlVersion}
                  etappen={etappen}
                />
              )}
              {t.key === 'aktivitaeten' && <Aktivitaeten key={sitzung.aktivitaeten} reise={reise} startId={sitzung.aktivitaeten} partner={partnerAktivitaeten} />}
              {t.key === 'mietwagen' && <DiscoverCarsMietwagen reise={reise} zentral />}
              {t.key === 'verbindungen' && <OmioImReiseplan key={sitzung.verbindungen} reise={reise} etappen={etappen} kanteId={sitzung.verbindungen} />}
            </div>
            {(t.key === 'fluege' || t.key === 'unterkunft' || t.key === 'aktivitaeten') && (
              <div className="org-angebote-hinweis">
                <ExterneAngeboteHinweis />
                <p className="org-note">
                  Einzelne Angebote in den eingebetteten Suchen liegen beim Anbieter und lassen sich hier nicht mit einem Herz merken. Eigene Links sammelst du in deiner Merkliste.
                </p>
                <Link href="/account/merkliste" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Merkliste öffnen</Link>
              </div>
            )}
          </section>
          <div id={uid + '-bestand-' + t.key} className="org-bestand-anker" tabIndex={-1}>
          {bestand[t.key].length > 0
            ? <OrganisierenBestand kategorie={t.key} eintraege={bestand[t.key]} onItem={onItem} />
            : <section className="org-bestand" data-organisieren-bestand={t.key} aria-label="Gespeicherte Reiseleistungen">
                <h3 className="text-subtitle text-foreground">Das hast du schon</h3>
                <p className="mt-2 break-words text-body text-muted-foreground">{LEER[t.key]}</p>
              </section>}
          </div>
        </div>
        </SuchbereichKontext.Provider>
        ))}
        <p className="org-anbieterhinweis">Anbieter öffnen sich separat. Deine gespeicherte Reise bleibt bei Jetnity; eine externe Buchung wird nicht automatisch übernommen. Was du dort buchst, trägst du danach im Reiseplan ein, damit alles an einem Ort bleibt.</p>
      </div>
    </section>
  )
}
