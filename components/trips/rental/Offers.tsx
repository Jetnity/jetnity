'use client'

import { PreisstandHinweis } from '@/components/trips/LeistungsStatus'
/* eslint-disable @next/next/no-img-element -- Provider images are allowlisted, transient and loaded directly without extending the image-optimizer trust boundary. */
import { useState, type ReactNode } from 'react'
import { ArrowUpRight, Car, ChevronRight, Star } from 'lucide-react'
import type { RentalOffer } from '@/lib/providers/discovercars/search/contract'
import { cancellationText } from '@/lib/providers/discovercars/search/cancellation'
import { BUTTON, CATEGORY, money, PRIMARY, TRANSMISSION } from './client'

const UNKNOWN = 'Nicht angegeben'
const AUFKLAPPEN = 'flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden'
const PFEIL = 'h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none'
function range(value: RentalOffer['deposit']) {
  if (value?.min == null || value.max == null) return UNKNOWN
  return value.min === value.max ? money(value.min, value.currency) : `${money(value.min, value.currency)} – ${money(value.max, value.currency)}`
}

function mileage(o: RentalOffer) {
  if (o.mileage?.unlimited === true) return 'Alle Kilometer frei'
  return o.mileage?.included_limit != null && o.mileage.unit ? `${o.mileage.included_limit} ${o.mileage.unit} inklusive` : UNKNOWN
}
function facts(o: RentalOffer) {
  return [
    ['Getriebe', TRANSMISSION[o.car.transmission ?? ''] ?? UNKNOWN],
    ['Sitze / Gepäck', `${o.car.seats ?? '–'} Sitze · ${o.car.bags ?? '–'} Gepäckstücke`],
    ['Kilometer', mileage(o)],
    ['Tankregelung', o.car.fuel === 'full_to_full' ? 'Voll / voll' : o.car.fuel === 'same_to_same' ? 'Gleicher Tankstand' : 'Siehe Mietbedingungen'],
    ['Kaution', range(o.deposit)], ['Selbstbeteiligung', range(o.excess)],
    ['Stornierung', cancellationText(o.cancellation)],
  ]
}
/** `suchzeit` fehlt, sobald die Details neu geladen wurden: Dann gilt der Suchzeitpunkt über der Liste für dieses Angebot nicht mehr. */
export function OfferCard({ offer: o, selected, onCompare, onDetails, expired, saveAction, suchzeit }: { offer: RentalOffer; selected: boolean; onCompare: () => void; onDetails: () => void; expired: boolean; saveAction?: ReactNode; suchzeit?: number }) {
  const storno = cancellationText(o.cancellation)
  const eckdaten = [
    o.car.seats != null ? `${o.car.seats} Sitze` : null,
    o.car.bags != null ? `${o.car.bags} Gepäck` : null,
    o.car.transmission ? TRANSMISSION[o.car.transmission] ?? null : null,
  ].filter(Boolean).join(' · ')
  return <article className={`flex min-w-0 flex-col rounded-card border bg-card p-4 sm:p-5 ${selected ? 'border-foreground ring-1 ring-inset ring-foreground' : 'border-border'}`}>
    <div className="relative">
      <div className="flex h-36 items-center justify-center rounded-control bg-muted"><VehicleImage offer={o} /></div>
      {saveAction}
    </div>
    <div className="mt-4 min-w-0">
      <h4 className="break-words text-subtitle text-foreground">{o.car.name}</h4>
      <p className="text-meta text-muted-foreground">{CATEGORY[o.car.category ?? ''] ?? 'Mietwagen'}, {o.guaranteed_model === true ? 'garantiertes Modell' : 'oder ähnlich'}</p>
      <p className="mt-2 text-body text-foreground">{eckdaten}</p>
      <ul className="mt-2 grid gap-1 text-body text-muted-foreground">
        <li>{mileage(o) === UNKNOWN ? 'Kilometer nicht angegeben' : mileage(o)}</li>
        <li>Stornierung: {storno.charAt(0).toLowerCase() + storno.slice(1)}</li>
        <li className="flex flex-wrap items-center gap-x-2">{o.supplier?.name ?? 'DiscoverCars'}
          {o.supplier?.rating != null ? <span className="inline-flex items-center gap-1 font-semibold text-foreground" aria-label={`Vermieterbewertung ${o.supplier.rating} bei DiscoverCars`}><Star className="h-3.5 w-3.5" aria-hidden="true" />{o.supplier.rating.toLocaleString('de-CH', { maximumFractionDigits: 1 })}</span> : null}
          {o.supplier?.review_count != null ? <span>{o.supplier.review_count} Bewertungen</span> : null}
        </li>
      </ul>
    </div>
    <div className="mt-auto min-w-0 pt-4">
      <p className="text-title text-foreground">{money(o.price.total, o.price.currency)}</p>
      <p className="text-meta text-muted-foreground">Gesamtpreis für deinen Mietzeitraum</p>
      {suchzeit === undefined ? <PreisstandHinweis /> : null}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1">
        <button className={BUTTON} type="button" disabled={expired} onClick={onDetails}>Angebot ansehen</button>
        <label className="org-check"><input type="checkbox" checked={selected} disabled={expired} onChange={onCompare} />Vergleichen<span className="sr-only">: {o.car.name} bei {o.supplier?.name}</span></label>
      </div>
    </div>
  </article>
}

function VehicleImage({ offer: o, eager = false }: { offer: RentalOffer; eager?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  return o.car.image && failedUrl !== o.car.image
    ? <img src={o.car.image} alt={o.car.name} width={300} height={180} loading={eager ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" onError={() => setFailedUrl(o.car.image ?? null)} className="h-full max-h-44 w-full object-contain p-2" />
    : <span className="text-muted-foreground"><Car className="h-12 w-12" strokeWidth={1.5} aria-hidden="true" /><span className="sr-only">Kein Fahrzeugbild verfügbar</span></span>
}

export function OfferComparison({ offers, onClose, preiszeiten }: { offers: RentalOffer[]; onClose: () => void; preiszeiten?: ReadonlyMap<string, number> }) {
  return <section aria-label="Mietwagenvergleich" className="min-w-0 rounded-card border border-border bg-card p-4 sm:p-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h4 className="text-subtitle text-foreground">Dein Vergleich</h4><button type="button" onClick={onClose} className={BUTTON}>Vergleich leeren</button></div>
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Vergleichstabelle, bei Bedarf seitlich scrollen">
      <table className="w-full text-left text-body text-foreground"><caption className="sr-only">Ausgewählte Mietwagen und ihre Bedingungen</caption><thead><tr><th className="p-3">Angebot</th>{offers.map(o => <th key={o.offer_id} scope="col" className="min-w-44 p-3 font-semibold">{o.car.name}<span className="block font-normal text-muted-foreground">{o.supplier?.name}</span></th>)}</tr></thead>
        <tbody>{['Gesamtpreis', ...facts(offers[0]).map(f => f[0])].map((label, i) => <tr key={label} className="border-t border-border"><th scope="row" className="p-3 font-medium">{label}</th>{offers.map(o => <td key={o.offer_id} className="p-3">{i === 0 ? <><span className="font-semibold">{money(o.price.total, o.price.currency)}</span>{preiszeiten?.has(o.offer_id) ? null : <PreisstandHinweis />}</> : facts(o)[i - 1][1]}</td>)}</tr>)}</tbody>
      </table>
    </div>
  </section>
}

export function OfferDetails({ offer: o, expired, expiresAt, onExpired }: { offer: RentalOffer; expired: boolean; expiresAt: number; onExpired: () => void }) {
  const yesNo = (value: boolean | null | undefined) => value == null ? UNKNOWN : value ? 'Erlaubt gemäss Mietbedingungen' : 'Nicht erlaubt'
  return <div className="grid gap-6 text-body text-foreground">
    <div className="grid min-w-0 items-center gap-5 sm:grid-cols-[1fr_1.3fr]">
      <div className="flex h-40 items-center justify-center rounded-control bg-muted"><VehicleImage offer={o} eager /></div>
      <div className="min-w-0"><p className="text-title">{money(o.price.total, o.price.currency)}</p><p className="text-muted-foreground">Gesamtpreis für deinen Mietzeitraum</p><PreisstandHinweis />
        <p className="mt-3 text-meta text-muted-foreground">Obligatorische Steuern und Gebühren sind laut DiscoverCars enthalten. Extras und bestimmte örtliche Rückgabegebühren können dazukommen.</p>
        <p className="mt-2">{CATEGORY[o.car.category ?? ''] ?? 'Mietwagen'}, {o.guaranteed_model === true ? 'garantiertes Modell' : 'oder ähnlich'}</p>
      </div>
    </div>
    <section><h4 className="text-subtitle">Auf einen Blick</h4><dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">{facts(o).map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-meta text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}</dl></section>
    <div className="grid gap-4 sm:grid-cols-2">{([['Abholung', o.pickup], ['Rückgabe', o.dropoff]] as const).map(([label, place]) => <div key={label} className="min-w-0 rounded-control bg-muted p-4"><h4 className="font-semibold">{label}</h4><p className="mt-1">{place?.location ?? UNKNOWN}</p><p>{place?.address}</p>{place?.instructions ? <p className="mt-2">{place.instructions}</p> : null}{place?.opening_hours ? <details className="group mt-2"><summary className={AUFKLAPPEN}>Öffnungszeiten<ChevronRight className={PFEIL} aria-hidden="true" /></summary>{Object.entries(place.opening_hours).map(([day, times]) => <p key={day}>{({ Mon: 'Montag', Tue: 'Dienstag', Wed: 'Mittwoch', Thu: 'Donnerstag', Fri: 'Freitag', Sat: 'Samstag', Sun: 'Sonntag' } as Record<string, string>)[day] ?? day}: {times}</p>)}</details> : null}</div>)}</div>
    <details className="group border-y border-border"><summary className={`${AUFKLAPPEN} min-h-14`}>Leistungen, Extras und Zahlung<ChevronRight className={PFEIL} aria-hidden="true" /></summary><div className="grid gap-5 pb-5">
    {(o.included_options?.length ?? 0) > 0 ? <div><h4 className="font-semibold">Enthalten laut Vermieter</h4><ul className="mt-2 list-inside list-disc">{o.included_options?.map((x, i) => <li key={i}>{x.name}</li>)}</ul></div> : null}
    {([['Optionale Extras', o.extras], ['Pflichtextras laut Vermieter', o.mandatory_extras]] as const).map(([title, extras]) => extras?.length ? <div key={title}><h4 className="font-semibold">{title}</h4><ul className="mt-2 divide-y divide-border">{extras.map((x, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2"><span>{x.name}</span><span>{money(x.price, o.price.currency)}{x.price_period === 'per_rental' ? ' / Anmietung' : x.price_period === 'per_day' ? ' / Tag' : ''}{x.payable === 'at_pickup' ? ' · vor Ort' : ''}</span></li>)}</ul></div> : null)}
    <dl className="grid gap-3 sm:grid-cols-2"><div><dt className="text-meta text-muted-foreground">Grenzübertritt</dt><dd>{yesNo(o.cross_border?.allowed)}</dd></div><div><dt className="text-meta text-muted-foreground">Fähren</dt><dd>{yesNo(o.cross_border?.ferry_allowed)}</dd></div></dl>
    {o.payment_methods?.length ? <div><h4 className="font-semibold">Zahlungsmittel laut Vermieter</h4><ul className="mt-2 divide-y divide-border">{o.payment_methods.filter(x => x.name).map((x, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2"><span>{x.name}</span><span>{({ paydeposit: 'Zahlung und Kaution', pay: 'Zahlung', deposit: 'Kaution', notaccepted: 'Nicht akzeptiert' } as Record<string, string>)[x.status ?? ''] ?? 'Bitte Mietbedingungen prüfen'}</span></li>)}</ul></div> : null}
    {o.coverage?.price != null ? <p><strong className="font-semibold">Zusätzlicher Schutz:</strong> {money(o.coverage.price, o.coverage.currency)}. Umfang und Bedingungen prüfst du beim Anbieter.</p> : null}
    </div></details>
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      {expired ? <p role="status">Das Suchergebnis ist abgelaufen. Bitte suche erneut.</p> : o.url.web ? <a href={o.url.web} target="_blank" rel="noopener noreferrer sponsored" referrerPolicy="no-referrer" onClick={e => { if (Date.now() >= expiresAt) { e.preventDefault(); onExpired() } }} className={PRIMARY}>Bei DiscoverCars buchen<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">, neuer Tab</span></a> : <p>Für dieses Angebot ist gerade kein Buchungslink verfügbar. Bitte suche erneut.</p>}
      {o.url.rental_conditions ? <a href={o.url.rental_conditions} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground">Vollständige Mietbedingungen<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">, neuer Tab</span></a> : null}
    </div>
    <p className="text-meta text-muted-foreground">Du buchst bei DiscoverCars. Es gelten die Mietbedingungen des Angebots, einige Angaben stehen in der Sprache des Vermieters.</p>
  </div>
}
