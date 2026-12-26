'use client'

// components/trips/AktivitaetKarte.tsx
//
// Eine Aktivitätsoption mit Jetnity-Labels. Nur rendern, wenn eine echte Option da ist.
// Preis, Buchung und Provision erklärt der eine Hinweis über der Liste.

import { PreisstandHinweis } from '@/components/trips/LeistungsStatus'
import type { ActivityOptionSichtbar } from '@/lib/activities/client-sicht'
import { ACTIVITY_MARKE_TEXT, type ActivityMarke } from '@/lib/activities/domain'
import { viatorBildAnzeigen } from '@/lib/providers/viator/activities/url'
import { betragLesbar } from '@/lib/trips/bezeichnungen'
import { ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'

import type { Trip } from '@/types/trips'
import { AktivitaetHerz } from '@/components/saved-offers/AktivitaetHerzen'
import { Kartenknopf } from '@/components/trips/reisekarte/Reisekarte'
import { istPosition } from '@/lib/maps/reisekarte'

function dauerText(minuten: number | null): string | null {
  if (minuten === null) return null
  if (minuten < 60) return `${minuten} Min.`
  const stunden = Math.floor(minuten / 60)
  const rest = minuten % 60
  return rest === 0 ? `${stunden} Std.` : `${stunden} Std. ${rest} Min.`
}

export default function AktivitaetKarte({
  reise, option,
  verweis = null,
  laeuft,
  onUebernehmen,
  onPruefen,
}: {
  reise?: Trip
  option: ActivityOptionSichtbar
  verweis?: { productUrl: string } | null
  laeuft: boolean
  onUebernehmen?: () => void
  onPruefen?: () => void
}) {
  const position = option.punkt && { lat: option.punkt.lat, lng: option.punkt.lon }
  const bild = viatorBildAnzeigen(option.bildUrl)
  const basis =
    option.provider !== 'viator'
      ? 'Preis laut Anbieter'
      : option.preisRolle === 'rrp_from'
        ? 'Preis ab, Verfügbarkeit noch nicht geprüft'
        : option.preisRolle === 'rrp_schedule'
          ? 'Preis aus dem Kalender, Verfügbarkeit noch nicht geprüft'
          : option.preisRolle === 'rrp_check'
            ? 'Preis aus der Verfügbarkeitsprüfung'
            : 'Preisgrundlage nicht angegeben'
  const fakten = [
    option.timeslot ? `${option.timeslot.startsAt}${option.timeslot.endsAt ? `–${option.timeslot.endsAt}` : ''}` : null,
    dauerText(option.dauerMinuten),
    option.bewertung !== null ? `Bewertung ${option.bewertung.toFixed(1)}` : null,
    option.stornierbar === true ? 'Stornierbar' : option.stornierbar === false ? 'Nicht stornierbar' : null,
  ].filter(Boolean).join(' · ')
  return (
    <article className="flex min-w-0 max-w-full flex-1 flex-col rounded-card border border-border bg-card p-4 sm:p-5">
      <div className="relative min-w-0">
        {/* Ohne Bild steht das Herz neben dem Text: Der Platz bleibt frei, auch bei grosser Schrift. */}
        {verweis && !bild ? <span aria-hidden="true" className="float-right ml-2 h-14 w-14" /> : null}
        {verweis ? <AktivitaetHerz url={verweis.productUrl} titel={option.title} hinweisAbstand={bild ? 'pb-3 pr-16' : 'pb-3'} /> : null}
        {bild ? (
          // Provider bytes stay on the original host. Next image optimization would fetch and cache them.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={bild} alt="" className="mb-4 aspect-[16/9] w-full rounded-control object-cover" />
        ) : null}
        <p className="text-meta text-muted-foreground">
          {option.locationName ? `Angebotsziel: ${option.locationName}` : 'Angebotsziel nicht eindeutig'}
        </p>
        {option.provider === 'viator' ? <p className="text-meta text-muted-foreground">Viator</p> : null}
        <h3 className="mt-0.5 break-words text-subtitle text-foreground">{option.title}</h3>
        {fakten ? <p className="mt-1 break-words text-body text-muted-foreground">{fakten}</p> : null}
        {option.provider === 'viator' ? <p className="mt-1 text-meta text-muted-foreground">Der Treffpunkt ist nicht angegeben.</p> : null}
        {option.konflikt === 'ueberschneidung' || option.labels.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-2 text-meta font-semibold">
            {option.konflikt === 'ueberschneidung' ? <li className="rounded-full bg-status-achtung-soft px-2.5 py-1 text-status-achtung">Überschneidet sich mit deinem Tag</li> : null}
            {option.labels.map((marke: ActivityMarke) => <li key={marke} className="rounded-full bg-muted px-2.5 py-1 text-foreground">{ACTIVITY_MARKE_TEXT[marke]}</li>)}
          </ul>
        ) : null}
        {option.reasons.length > 0 ? (
          <ul className="mt-3 grid gap-1 text-meta text-muted-foreground">
            {option.reasons.map((grund) => <li key={grund} className="break-words">{grund}</li>)}
          </ul>
        ) : null}
        {reise && istPosition(position) && <Kartenknopf reise={reise} ort={{
          id: 'angebot-' + option.provider + '-' + option.externalRef, name: option.title, art: 'Besuch', position, tage: [],
        }}>Auf Karte ansehen</Kartenknopf>}
      </div>

      <div className="mt-auto min-w-0 pt-4">
        {option.preis !== null && option.preisWaehrung ? <>
          <p className="text-subtitle text-foreground">{betragLesbar(option.preis, option.preisWaehrung)}</p>
          <p className="text-meta text-muted-foreground">{basis}</p>
        </> : null}
        <PreisstandHinweis />
        <div className="mt-4 flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
          {onUebernehmen && (
            <button type="button" onClick={onUebernehmen} disabled={laeuft} className={ORGANISIEREN_SEKUNDAER_KLASSE}>
              In die Reise
            </button>
          )}
          {onPruefen && (
            <button type="button" onClick={onPruefen} className="min-h-11 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground">
              Angebot prüfen
            </button>
          )}
          {verweis ? (
            <a
              href={verweis.productUrl}
              rel="sponsored noopener noreferrer"
              target="_blank"
              className="inline-flex min-h-11 items-center break-words text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground"
            >
              Beim Anbieter ansehen
            </a>
          ) : null}
          {verweis ? <p className="mt-2 text-meta text-muted-foreground">Gesponserter Hinweis. Keine bestätigte Provision.</p> : null}
        </div>
      </div>
    </article>
  )
}
