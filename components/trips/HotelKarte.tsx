'use client'

// components/trips/HotelKarte.tsx
//
// Eine Hoteloption mit Jetnity-Labels. Nur rendern, wenn eine echte Option da ist.
// Dass noch nichts gebucht ist, sagt der eine Hinweis über der Liste.

import { PreisstandHinweis } from '@/components/trips/LeistungsStatus'
import type { HotelOptionSichtbar } from '@/lib/hotels/client-sicht'
import { HOTEL_MARKE_TEXT, type HotelMarke } from '@/lib/hotels/domain'
import { betragLesbar } from '@/lib/trips/bezeichnungen'
import { ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'

export default function HotelKarte({
  option,
  laeuft,
  onUebernehmen,
}: {
  option: HotelOptionSichtbar
  laeuft: boolean
  onUebernehmen?: () => void
}) {
  return (
    <article className="flex h-full min-w-0 flex-col rounded-card border border-border bg-card p-4 sm:p-5">
      <h3 className="break-words text-subtitle text-foreground">{option.name}</h3>
      <p className="mt-0.5 break-words text-body text-muted-foreground">
        {[option.quartierName, option.adresse].filter(Boolean).join(' · ') || 'Genaue Lage beim Anbieter prüfen'}
      </p>
      <p className="mt-1 text-body text-muted-foreground">
        {[
          option.sterne !== null ? `${option.sterne} Sterne` : null,
          option.bewertung !== null ? `Bewertung ${option.bewertung.toFixed(1)}` : null,
          option.fruehstueckEnthalten === true ? 'Frühstück enthalten' : null,
          option.stornierbar === true ? 'Stornierbar' : option.stornierbar === false ? 'Nicht stornierbar' : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {option.labels.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2 text-meta font-semibold text-foreground">
          {option.labels.map((marke: HotelMarke) => <li key={marke} className="rounded-full bg-muted px-2.5 py-1">{HOTEL_MARKE_TEXT[marke]}</li>)}
        </ul>
      ) : null}
      {option.reasons.length > 0 ? (
        <ul className="mt-3 grid gap-1 text-meta text-muted-foreground">
          {option.reasons.map((grund) => <li key={grund}>{grund}</li>)}
        </ul>
      ) : null}
      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pt-4">
        <div className="min-w-0">
          <p className="text-subtitle text-foreground">
            {betragLesbar(option.preisGesamt, option.preisWaehrung)} <span className="text-body font-normal text-muted-foreground">für den ganzen Aufenthalt</span>
          </p>
          <p className="text-meta text-muted-foreground">{betragLesbar(option.preisProNacht, option.preisWaehrung)} pro Nacht</p>
          <PreisstandHinweis />
        </div>
        {onUebernehmen && (
          <button type="button" onClick={onUebernehmen} disabled={laeuft} className={ORGANISIEREN_SEKUNDAER_KLASSE}>
            In die Reise
          </button>
        )}
      </div>
    </article>
  )
}
