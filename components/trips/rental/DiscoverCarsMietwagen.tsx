'use client'

import { suchzeitText } from '@/lib/trips/angebot-buchung-anzeige'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import SelbstEintragen from '@/components/trips/organisieren/SelbstEintragen'
import Suchabschnitt from '@/components/trips/organisieren/Suchabschnitt'
import { SucheKnopf } from '@/components/trips/organisieren/Suchfelder'
import Suchkalender from '@/components/trips/organisieren/auswahl/Suchkalender'
import Suchleiste from '@/components/trips/organisieren/suchleiste/Suchleiste'
import Suchpopover from '@/components/trips/organisieren/suchleiste/Suchpopover'
import { useSuchbereichAktiv } from '@/components/trips/organisieren/SuchbereichKontext'
import { Wahlchip, Wahlreihe } from '@/components/ui/wahlchip'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import { landName } from '@/lib/country/darstellung'
import { hotelEtappenName } from '@/lib/trips/hotel-suchbelegung'
import { hotelDaten } from '@/lib/trips/organisieren/katalog'
import { eintragVorgabe } from '@/lib/trips/organisieren/offen'
import LandFeld from '@/components/country/LandFeld'
import DiscoverCarsSuche from '@/components/trips/DiscoverCarsSuche'
import { DISCOVERCARS_GENERISCH_HREF } from '@/lib/providers/discovercars/affiliate/ziel'
import { offersForView, SEARCH_CURRENCIES, searchInput, type RentalResults, type RentalStation, type RentalOffer } from '@/lib/providers/discovercars/search/contract'
import { discoverCarsWidgetFreigegeben } from '@/lib/providers/discovercars/widget/renderer'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import type { Trip } from '@/types/trips'
import StationField from './StationField'
import RentalHeart from '@/components/saved-offers/RentalHeart'
import RentalHearts from '@/components/saved-offers/RentalHearts'
import { OfferCard, OfferComparison, OfferDetails } from './Offers'
import { BUTTON, CATEGORY, FIELD, rentalDate, rentalRequest } from './client'
import { Ladeplatzhalter } from '@/components/ui/ladeplatzhalter'

/** Wohnen alle Reisenden im selben Land, ist es für die fahrende Person vorgeschlagen. Sonst bleibt das Feld leer. */
function gemeinsamerWohnsitz(reise: Trip): string {
  const laender = new Set((reise.party ?? []).map((person) => person.residenceCountryCode ?? ''))
  return laender.size === 1 ? [...laender][0]! : ''
}

const DIREKTLINK = 'inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground'

/** Zeitpunkt einer Handlung. Nur in Ereignissen und Effekten, nie beim Rendern. */
const jetzt = () => Date.now()

/** Mietwagensuche in Organisieren und im geöffneten Eintrag. */
export default function DiscoverCarsMietwagen({ reise, satz }: { reise: Trip; satz?: string | null }) {
  const id = useId()
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const [etappeId, setEtappeId] = useState(etappen[0]?.id ?? '')
  const zeitraum = hotelDaten(reise, etappen[0])
  const [pickup, setPickup] = useState<RentalStation | null>(null)
  const [dropoff, setDropoff] = useState<RentalStation | null>(null)
  const [pickupQuery, setPickupQuery] = useState(etappen[0] ? gespeicherteEtappeAnzeigen(etappen[0]) : '')
  const [dropoffQuery, setDropoffQuery] = useState('')
  const [oneWay, setOneWay] = useState(false)
  const [pickupDate, setPickupDate] = useState(zeitraum.anreise)
  const [dropoffDate, setDropoffDate] = useState(zeitraum.abreise)
  const [pickupTime, setPickupTime] = useState('10:00')
  const [dropoffTime, setDropoffTime] = useState('10:00')
  const [age, setAge] = useState('')
  const [residence, setResidence] = useState(() => gemeinsamerWohnsitz(reise))
  const [currency, setCurrency] = useState<string>((SEARCH_CURRENCIES as readonly string[]).includes(reise.currency) ? reise.currency : 'CHF')
  const [result, setResult] = useState<RentalResults | null>(null)
  const [preiszeiten, setPreiszeiten] = useState<ReadonlyMap<string, number>>(() => new Map())
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [angabenOffen, setAngabenOffen] = useState(false)
  const [angabenFehlen, setAngabenFehlen] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const providerUnavailable = useCallback(() => setUnavailable(true), [])
  const ausfallHinweis = useRef<HTMLParagraphElement>(null)
  // Das benutzte Feld verschwindet mit dem Formular; der Fokus geht auf den Satz, der es ersetzt.
  useEffect(() => { if (unavailable) ausfallHinweis.current?.focus({ preventScroll: true }) }, [unavailable])
  const [transmission, setTransmission] = useState('')
  const [category, setCategory] = useState('')
  const [order, setOrder] = useState('price')
  const [limit, setLimit] = useState(12)
  const [compare, setCompare] = useState<string[]>([])
  const [selected, setSelected] = useState<RentalOffer | null>(null)
  const aktiv = useSuchbereichAktiv()
  if (!aktiv && selected) setSelected(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailMessage, setDetailMessage] = useState('')
  const [now, setNow] = useState(0)
  const request = useRef<AbortController | null>(null)
  const detailRequest = useRef<AbortController | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const expired = !!result && now >= result.expiresAt

  useEffect(() => {
    return () => { request.current?.abort(); detailRequest.current?.abort() }
  }, [])
  useEffect(() => {
    if (!result) return
    const checkExpiry = () => setNow(Date.now())
    const timer = setTimeout(checkExpiry, Math.max(0, result.expiresAt - Date.now()))
    window.addEventListener('focus', checkExpiry)
    document.addEventListener('visibilitychange', checkExpiry)
    return () => { clearTimeout(timer); window.removeEventListener('focus', checkExpiry); document.removeEventListener('visibilitychange', checkExpiry) }
  }, [result])
  useEffect(() => {
    if (!aktiv) detailRequest.current?.abort()
  }, [aktiv])
  useEffect(() => {
    if (selected && dialog.current && !dialog.current.open) dialog.current.showModal()
    if (!selected) dialog.current?.close()
  }, [selected])
  const close = () => { detailRequest.current?.abort(); setSelected(null); setDetailMessage('') }
  const invalidate = () => {
    request.current?.abort(); detailRequest.current?.abort(); setLoading(false); setResult(null); setPreiszeiten(new Map())
    setCompare([]); setSelected(null); setMessage(''); setUnavailable(false); setLimit(12); setAngabenFehlen(false)
  }
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget
    e.preventDefault(); invalidate()
    if (!pickup || (oneWay && !dropoff)) {
      setMessage(oneWay ? 'Bitte wähle Abhol- und Rückgabeort aus den Vorschlägen.' : 'Bitte wähle den Abholort aus den Vorschlägen.')
      form.querySelector<HTMLElement>(pickup ? '.org-station:nth-child(2) input' : '.org-station input')?.focus()
      return
    }
    // Die Felder im Popover sind geschlossen nicht im Dokument; der Browser kann sie nicht selbst anmahnen.
    if (!pickupTime || !dropoffTime || !age || !residence) {
      setMessage('Bitte ergänze Alter und Wohnsitzland der Person am Steuer sowie Abhol- und Rückgabezeit.')
      setAngabenFehlen(true); setAngabenOffen(true)
      form.querySelector<HTMLElement>('[name="fahrer"]')?.focus()
      return
    }
    const input = searchInput.safeParse({ pickup, dropoff: oneWay ? dropoff : null, pickupDate, pickupTime, dropoffDate, dropoffTime, age: Number(age), residence, currency })
    if (!input.success) { setMessage('Bitte prüfe Mietdaten, Uhrzeiten, Fahreralter (18–99 Jahre) und Wohnsitzland. Die Rückgabe muss nach der Abholung liegen.'); return }
    const controller = new AbortController(); request.current = controller; setLoading(true)
    try {
      const data = await rentalRequest({ action: 'search', search: input.data }, controller.signal)
      if (controller.signal.aborted) return
      if (data.status === 'ok' && data.kind === 'search') {
        setResult(data.result); setPreiszeiten(new Map(data.result.offers.map(o => [o.offer_id, data.result.searchedAt] as const))); setNow(jetzt()); setCategory(''); setTransmission(''); setOrder('price')
        requestAnimationFrame(() => resultHeading.current?.focus({ preventScroll: true }))
      } else if (data.status !== 'ok') { setMessage(data.message); setUnavailable(data.status === 'unavailable') }
    } catch { if (!controller.signal.aborted) setMessage('Die Verbindung wurde unterbrochen. Bitte versuche die Suche erneut.') }
    finally { if (!controller.signal.aborted) setLoading(false) }
  }
  const handleOfferDetails = async (offer: RentalOffer) => {
    if (!result || jetzt() >= result.expiresAt) { setNow(jetzt()); return }
    detailRequest.current?.abort(); const controller = new AbortController(); detailRequest.current = controller
    setSelected(offer); setDetailLoading(true); setDetailMessage('')
    try {
      const data = await rentalRequest({ action: 'detail', token: offer.token }, controller.signal)
      if (controller.signal.aborted) return
      if (data.status === 'ok' && data.kind === 'detail') {
        setSelected(data.offer)
        // A detail response contains no matching price-observation time.
        setPreiszeiten(old => { const next = new Map(old); next.delete(data.offer.offer_id); return next })
        setResult(r => r ? { ...r, offers: r.offers.map(o => o.offer_id === data.offer.offer_id ? data.offer : o) } : null)
      } else if (data.status !== 'ok') setDetailMessage(data.message)
    } catch { if (!controller.signal.aborted) setDetailMessage('Die Fahrzeugdetails konnten nicht geladen werden. Bitte versuche es erneut.') }
    finally { if (!controller.signal.aborted) setDetailLoading(false) }
  }
  const visible = result ? offersForView(result.offers, transmission, category, order) : []
  const comparison = result?.offers.filter(o => compare.includes(o.offer_id)) ?? []
  const categories = [...new Set(result?.offers.map(o => o.car.category).filter((c): c is string => !!c) ?? [])]
  const suchbegriff = (text: string) => etappen.find((etappe) => gespeicherteEtappeAnzeigen(etappe) === text.trim())?.name ?? text
  const aufenthaltWaehlen = (stageId: string) => {
    const etappe = etappen.find((kandidat) => kandidat.id === stageId)
    if (!etappe) return
    const daten = hotelDaten(reise, etappe)
    invalidate()
    setEtappeId(stageId)
    setPickup(null)
    setPickupQuery(gespeicherteEtappeAnzeigen(etappe))
    setPickupDate(daten.anreise)
    setDropoffDate(daten.abreise)
  }
  const direkt = <a href={DISCOVERCARS_GENERISCH_HREF} target="_blank" rel="noopener noreferrer sponsored" referrerPolicy="no-referrer" className={DIREKTLINK}>Direkt bei DiscoverCars suchen<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">, neuer Tab</span></a>
  const eintragen = <SelbstEintragen kategorie="mietwagen" vorgabe={eintragVorgabe(reise, 'mietwagen', { datum: pickupDate, etappeId })} />
  if (unavailable) {
    return <div data-discovercars-native="1" className="org-workspace grid min-w-0 gap-10 sm:gap-12">
      <section aria-labelledby={`${id}-titel`} className="min-w-0">
        <h3 id={`${id}-titel`} className="text-title text-foreground">Mietwagen suchen</h3>
        <p ref={ausfallHinweis} tabIndex={-1} role="status" className="mt-1 max-w-prose text-body text-muted-foreground outline-none">Die Mietwagensuche ist hier gerade nicht verfügbar. Du kannst direkt beim Anbieter suchen und deinen Mietwagen danach selbst eintragen.</p>
        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-4">{direkt}<p className="text-meta text-muted-foreground">Bei einer Buchung kann Jetnity eine Provision erhalten.</p></div>
        {discoverCarsWidgetFreigegeben() ? <div className="mt-4"><DiscoverCarsSuche /></div> : null}
      </section>
      {eintragen}
    </div>
  }
  return <div data-discovercars-native="1" className="org-workspace grid min-w-0 gap-10 sm:gap-12">
    <Suchabschnitt titel="Mietwagen suchen" satz={satz}>
      {etappen.length > 1 ? <Wahlreihe label="Aufenthalt" className="mb-3.5" umbrechen>
        {etappen.map(etappe => <Wahlchip key={etappe.id} gewaehlt={etappe.id === etappeId} onClick={() => aufenthaltWaehlen(etappe.id)}>{hotelEtappenName(reise, etappe)}</Wahlchip>)}
      </Wahlreihe> : null}
      <form className="org-form" aria-label="Mietwagen suchen und vergleichen" onSubmit={submit} onChangeCapture={invalidate}>
        <Suchleiste anzahlOrte={oneWay ? 2 : 1} orte={<>
          <StationField onUnavailable={providerUnavailable} label="Abholort" query={pickupQuery} suchbegriff={suchbegriff(pickupQuery)} value={pickup} onQuery={q => { invalidate(); setPickupQuery(q); setPickup(null) }} onSelect={s => { invalidate(); setPickup(s); setPickupQuery(s.name) }} />
          {oneWay && <StationField onUnavailable={providerUnavailable} label="Rückgabeort" query={dropoffQuery} suchbegriff={suchbegriff(dropoffQuery)} value={dropoff} onQuery={q => { invalidate(); setDropoffQuery(q); setDropoff(null) }} onSelect={s => { invalidate(); setDropoff(s); setDropoffQuery(s.name) }} />}
        </>}>
          <Suchkalender start={pickupDate} ende={dropoffDate} startLabel="Abholung" endeLabel="Rückgabe"
            min={heutigesDatum()} max="9999-12-31" minTage={0} maxTage={365} dauerAnzeigen={false} kontext="Dein Mietzeitraum"
            setzen={(start, ende) => { invalidate(); setPickupDate(start); setDropoffDate(ende) }} />
          <Suchpopover name="fahrer" label="Fahrer und Zeiten" offen={angabenOffen} setOffen={setAngabenOffen} ungueltig={angabenFehlen}
            beschrieben={angabenFehlen ? `${id}-meldung` : undefined}
            wert={age && residence ? `${age} Jahre, ${landName(residence, 'de')}` : age ? `${age} Jahre` : 'Alter offen'}>
            <div className="sl-felder">
              <label>Alter am Steuer<input type="number" inputMode="numeric" min={18} max={99} value={age} placeholder="18–99" onChange={e => setAge(e.target.value)} /></label>
              <label>Währung<select value={currency} onChange={e => setCurrency(e.target.value)}>{SEARCH_CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></label>
              <LandFeld label="Wohnsitzland" value={residence} onChange={v => { invalidate(); setResidence(v) }} optional={false} searchable={false} />
              <label>Abholzeit<input type="time" value={pickupTime} onChange={e => setPickupTime(e.target.value)} /></label>
              <label>Rückgabezeit<input type="time" value={dropoffTime} onChange={e => setDropoffTime(e.target.value)} /></label>
            </div>
          </Suchpopover>
          <SucheKnopf busy={loading} />
        </Suchleiste>
        <div className="org-sub">
          <label className="org-check"><input type="checkbox" checked={oneWay} onChange={e => setOneWay(e.target.checked)} /> Rückgabe an einem anderen Ort</label>
          {direkt}
        </div>
        {loading ? <p role="status" className="mt-4 text-body text-muted-foreground">Fahrzeuge und Preise werden abgefragt. Das kann einige Sekunden dauern.</p> : null}
        {message ? <p role="alert" id={`${id}-meldung`}>{message}</p> : null}
      </form>
    </Suchabschnitt>
    {result ? <section aria-labelledby={`${id}-ergebnis`} className="grid min-w-0 gap-4" aria-busy={loading}>
      <div>
        <h3 id={`${id}-ergebnis`} ref={resultHeading} tabIndex={-1} className="text-title text-foreground outline-none">{result.offers.length ? `${result.offers.length} Mietwagen` : 'Keine Mietwagen für diese Suche'}</h3>
        <p className="mt-1 text-body text-muted-foreground">{pickup?.name} · {rentalDate(pickupDate)} {pickupTime} – {rentalDate(dropoffDate)} {dropoffTime}{oneWay ? ` · Rückgabe: ${dropoff?.name}` : ''}</p>
        <p className="mt-1 text-meta text-muted-foreground">Preise von DiscoverCars, Suche vom {suchzeitText(result.searchedAt) ?? 'unbekannten Zeitpunkt'}. Sie können sich ändern.</p>
      </div>
      {expired ? <p role="status" className="rounded-control bg-muted px-4 py-3 text-body text-foreground">Diese Suche ist abgelaufen. Mit «Suchen» lädst du aktuelle Preise.</p> : null}
      {result.omitted > 0 ? <p className="text-meta text-muted-foreground">Einige unvollständige Angebote konnten nicht angezeigt werden.</p> : null}
      {!result.offers.length ? <p className="text-body text-foreground">Versuche einen anderen Ort oder einen anderen Zeitraum.</p> : <>
        <div className="grid min-w-0 gap-4 sm:grid-cols-3">
          <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-foreground">Getriebe<select className={FIELD} value={transmission} onChange={e => { setTransmission(e.target.value); setLimit(12) }}><option value="">Alle</option><option value="automatic">Automatik</option><option value="manual">Schaltung</option></select></label>
          <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-foreground">Fahrzeugklasse<select className={FIELD} value={category} onChange={e => { setCategory(e.target.value); setLimit(12) }}><option value="">Alle</option>{categories.map(c => <option key={c} value={c}>{CATEGORY[c] ?? c}</option>)}</select></label>
          <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-foreground">Sortieren<select className={FIELD} value={order} onChange={e => setOrder(e.target.value)}><option value="price">Niedrigster Gesamtpreis</option><option value="rating">Beste Vermieterbewertung</option></select></label>
        </div>
        {comparison.length ? <OfferComparison offers={comparison} preiszeiten={preiszeiten} onClose={() => setCompare([])} /> : null}
        {transmission || category ? <p role="status" className="text-meta text-muted-foreground">{visible.length ? `${visible.length} passende Angebote` : 'Zu diesen Filtern gibt es keine Treffer. Ändere Getriebe oder Fahrzeugklasse.'}</p> : null}
        <RentalHearts key={result.searchedAt} offers={result.offers.map(o => o.offer_id)} timing={{ starts_on: pickupDate || null, ends_on: dropoffDate || null, starts_at: pickupTime || null, ends_at: dropoffTime || null }}>
        <div data-rental-grid className="grid min-w-0 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.slice(0, limit).map(o => <OfferCard key={o.offer_id} offer={o} suchzeit={preiszeiten.get(o.offer_id)} saveAction={<RentalHeart offerId={o.offer_id} token={o.token} title={o.car.name} disabled={expired} context={{ destination: pickup?.name ?? null, starts_on: pickupDate || null, ends_on: dropoffDate || null, starts_at: pickupTime || null, ends_at: dropoffTime || null }} />} selected={compare.includes(o.offer_id)} expired={expired} onDetails={() => void handleOfferDetails(o)} onCompare={() => setCompare(ids => ids.includes(o.offer_id) ? ids.filter(x => x !== o.offer_id) : ids.length < 3 ? [...ids, o.offer_id] : ids)} />)}
        </div>
        </RentalHearts>
        {compare.length === 3 ? <p role="status" className="text-meta text-muted-foreground">Du vergleichst drei Fahrzeuge. Entferne eines, um ein anderes hinzuzufügen.</p> : null}
        {visible.length > limit ? <button type="button" className={`${BUTTON} justify-self-center`} onClick={() => setLimit(x => x + 12)}>Weitere {visible.length - limit} anzeigen</button> : null}
      </>}
    </section> : null}
    {eintragen}
    <dialog ref={dialog} aria-labelledby={`${id}-detail-title`} onCancel={close} onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation() }} onClick={e => { if (e.target === e.currentTarget) close() }} className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-card border border-border bg-card p-0 text-foreground backdrop:bg-black/50">
      {selected ? <><div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-6"><div className="min-w-0"><h3 id={`${id}-detail-title`} className="text-title text-foreground">{selected.car.name}</h3><p className="text-meta text-muted-foreground">{selected.supplier?.name ?? 'DiscoverCars'}</p></div><button type="button" onClick={close} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-foreground hover:bg-muted" aria-label="Fahrzeugdetails schliessen"><X className="h-5 w-5" aria-hidden="true" /></button></div>
        <div className="p-4 sm:p-6">{detailLoading ? <Ladeplatzhalter sichtbar zeilen={2} status="Fahrzeugdetails werden geladen …" /> : detailMessage ? <div role="alert"><p className="text-body">{detailMessage}</p><button type="button" className={`${BUTTON} mt-4`} onClick={() => void handleOfferDetails(selected)}>Erneut versuchen</button></div> : <OfferDetails offer={selected} expired={expired} expiresAt={result?.expiresAt ?? 0} onExpired={() => setNow(Date.now())} />}</div>
      </> : null}
    </dialog>
  </div>
}
