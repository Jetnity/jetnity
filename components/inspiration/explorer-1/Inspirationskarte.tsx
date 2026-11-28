'use client'

import { useState } from 'react'
import { ArrowRight, MapPin } from 'lucide-react'
import { Ortsbild, OrtsbildNachweis, Ortsbildgruppe } from '@/components/inspiration/Ortsbild'
import { inspirationsbild } from '@/lib/inspiration/bildfreigabe'
import { THEMEN, type EntdeckenZiel } from '@/lib/inspiration/explorer-1/katalog'
import type { UnsplashFoto } from '@/lib/travel-images/foto'

export default function Inspirationskarte({ ziel, zuerst, foto = null }: { ziel: EntdeckenZiel; zuerst: boolean; foto?: UnsplashFoto | null }) {
  const [bildFehlt, setBildFehlt] = useState(false)
  const ohneFoto = inspirationsbild(ziel.image)
  const mitFoto = foto ? inspirationsbild(ziel.image, foto) : null
  return (
    <Ortsbildgruppe>
    <div className="relative h-full min-w-0">
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-panel border border-border bg-card shadow-card">
      <div className="relative aspect-[16/10] bg-muted">
        {bildFehlt ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-5 text-foreground" role="img" aria-label={`Bild von ${ziel.name} nicht verfügbar`}>
            <MapPin className="h-8 w-8" aria-hidden="true" />
            <span className="text-sm">Bild nicht verfügbar</span>
          </div>
        ) : (
          <Ortsbild
            foto={foto}
            rueckfall={{ src: ohneFoto.src, alt: ohneFoto.neutral ? '' : (ohneFoto.beschreibung ?? `Reiseinspiration ${ziel.name}, ${ziel.country}`) }}
            eager={zuerst}
            sizes="(max-width: 767px) 100vw, (max-width: 1280px) 50vw, 600px"
            className="object-cover"
            onRueckfallFehler={() => setBildFehlt(true)}
          />
        )}
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-7">
        <p className="text-meta text-muted-foreground">{ziel.country}</p>
        <h3 className="mt-1 text-3xl font-semibold tracking-[-0.035em] text-foreground">{ziel.name}</h3>
        <ul aria-label="Redaktionelle Themen" className="mt-3 flex flex-wrap gap-2">
          {ziel.themen.map((id) => <li key={id} className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground">{THEMEN.find((thema) => thema.id === id)?.label}</li>)}
        </ul>
        <p className="mt-4 text-body text-muted-foreground">{ziel.beschreibung}</p>
        <details className="mt-4 rounded-card border border-border p-1">
          <summary className="min-h-11 cursor-pointer rounded-control px-3 py-3 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            Reiseidee für {ziel.name}
          </summary>
          <div className="px-3 pb-3 text-body text-muted-foreground">
            <p>{ziel.idea}</p>
            <p className="mt-2">Ein Vorschlag zum Anpassen. Dauer und Aktivitäten sind Ideen; deine Daten und Wünsche legst du in der Planung fest.</p>
          </div>
        </details>
        <div className="mt-auto pt-5">
          {ziel.href ? (
            <a href={ziel.href} className="flex min-h-11 items-center justify-between gap-3 rounded-control bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
              Reise mit diesem Ziel planen<span className="sr-only">: {ziel.name}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>
          ) : <p role="status" className="text-meta text-muted-foreground">Dieses Ziel kann gerade nicht an die Planung übergeben werden.</p>}
        </div>
      </div>
    </article>
    {bildFehlt ? null : <OrtsbildNachweis foto={mitFoto?.nachweis ?? null} rueckfall={ohneFoto.nachweis} ecke="oben-rechts" richtung="unten" />}
    </div>
    </Ortsbildgruppe>
  )
}
