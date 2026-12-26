'use client'

import { useId, useRef, useState } from 'react'
import { ChevronDown, MapPin } from 'lucide-react'
import type { Trip, TripSource } from '@/types/trips'
import { GRENZEN } from '@/lib/trips/schema'
import OrtSuche from '@/components/places/OrtSuche'
import type { OrtAuswahl } from '@/lib/places/auswahl'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import StoppVorschau from './StoppVorschau'
import { AUSWAHL, EINGABE, FELD, HAUPTKNOPF, NEBENKNOPF } from './knoepfe'
import { AENDERUNG_GRENZEN } from '@/lib/reiseaenderung/schema'
import { gastManuellSpeichern } from '@/lib/reiseaenderung/direct/gast'
import { manuellVorschau, type ManuelleVorschau } from '@/lib/reiseaenderung/direct/speichern'
import { manuelleAenderungVorschau, manuelleAenderungUebernehmen } from '@/lib/reiseaenderung/aktionen'

/** Ein weiteres Ziel in die Route einfügen: Angaben, Vorschau, übernehmen. */
export default function StoppForm({
  trip,
  quelle,
  nach,
  position,
  onKarte,
  onPosition,
  onClose,
  onSaved,
}: {
  trip: Trip
  quelle: TripSource
  nach: string | null
  position: { lat: number; lng: number } | null
  onKarte: () => void
  onPosition: (point: { lat: number; lng: number } | null) => void
  onClose: () => void
  onSaved: (trip: Trip) => void
}) {
  const [basis] = useState(trip)
  const [name, setName] = useState('')
  const [ort, setOrt] = useState<OrtAuswahl | null>(null)
  const ortFeld = useId()
  const [tage, setTage] = useState('1')
  const [after, setAfter] = useState(nach ?? '')
  const [preview, setPreview] = useState<ManuelleVorschau | null>(null)
  const [coordsText, setCoordsText] = useState<{ lat: string; lng: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const [status, setStatus] = useState('')
  const [ungewiss, setUngewiss] = useState(false)
  const stale = basis.revision !== trip.revision
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (lock.current || stale) return
    const coord = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')))
    const pin =
      coordsText && (coordsText.lat.trim() || coordsText.lng.trim())
        ? { lat: coord(coordsText.lat), lng: coord(coordsText.lng) }
        : position
    if (
      pin &&
      (!Number.isFinite(pin.lat) ||
        Math.abs(pin.lat) > 90 ||
        !Number.isFinite(pin.lng) ||
        Math.abs(pin.lng) > 180)
    ) {
      setStatus('Der Breitengrad liegt zwischen −90 und 90, der Längengrad zwischen −180 und 180.')
      return
    }
    lock.current = true
    setBusy(true)
    setStatus('')
    try {
      if (!preview) {
        const rahmen = { tage: Number(tage), nachEtappeId: after || null }
        const eingabe = {
          neuerStopp: ort ? { ...rahmen, ortId: ort.id } : { ...rahmen, name: name.trim(), position: pin },
        }
        if (!ort && (!name.trim() || name.trim().length > GRENZEN.ort)) {
          setStatus(name.trim() ? `Der Ortsname darf höchstens ${GRENZEN.ort} Zeichen haben.` : 'Gib an, wohin du reist.')
          return
        }
        const seed = crypto.randomUUID()
        const result =
          quelle === 'guest'
            ? await manuellVorschau(basis, eingabe, seed)
            : await manuelleAenderungVorschau({
                tripId: basis.id,
                basisRevision: basis.revision,
                eingabe,
                seed,
              })
        if (result.ok) setPreview(result.vorschau)
        else setStatus(result.meldung)
      } else {
        const request = { ...preview.anfrage, nurPruefen: ungewiss }
        const result =
          quelle === 'guest'
            ? await gastManuellSpeichern(request)
            : await manuelleAenderungUebernehmen(request)
        if (result.ok) {
          onSaved(result.reise)
          return
        }
        setStatus(result.meldung)
        setUngewiss(result.art === 'ungewiss')
      }
    } catch {
      setUngewiss(!!preview)
      setStatus(
        preview
          ? 'Wir wissen noch nicht, ob das Ziel gespeichert ist. Prüfe es bitte noch einmal.'
          : 'Die Vorschau lädt gerade nicht. Versuch es gleich noch einmal.',
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const gesperrt = busy || stale
  return (
    <form data-ziel-form onSubmit={submit} className="grid min-w-0 gap-5" onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented && !busy && !ungewiss) { e.preventDefault(); onClose() } }}>
      <div>
        <h2 className="text-title text-foreground">{preview ? 'Das ändert sich' : 'Ziel hinzufügen'}</h2>
        {preview ? null : <p className="mt-1 text-body text-muted-foreground">Die Tage danach rücken nach hinten. Du siehst zuerst eine Vorschau.</p>}
      </div>
      {preview ? <StoppVorschau vorschau={preview} /> : (
        <fieldset disabled={gesperrt} className="grid min-w-0 gap-4 rounded-card border border-border bg-card p-5 sm:p-6">
          <div className={FELD}>
            <label htmlFor={ortFeld}>Wohin?</label>
            <OrtSuche
              inputId={ortFeld}
              rolle="ziel"
              variante="field"
              value={ort}
              initialText={name}
              placeholder="Stadt, Insel oder Region"
              disabled={gesperrt}
              onChange={(wahl, text) => {
                setName(text)
                setOrt(wahl)
                setStatus('')
                if (wahl || ort) {
                  setCoordsText(null)
                  onPosition(null)
                }
              }}
            />
          </div>
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <label className={FELD}>
              Nach welchem Ziel?
              <select value={after} onChange={(e) => setAfter(e.target.value)} className={AUSWAHL}>
                <option value="">Am Ende der Reise</option>
                {[...basis.stages].sort((a, b) => a.position - b.position).map((s) => <option value={s.id} key={s.id}>{gespeicherteEtappeAnzeigen(s)}</option>)}
              </select>
            </label>
            <label className={FELD}>
              Wie viele Tage?
              <input type="number" inputMode="numeric" min={1} max={AENDERUNG_GRENZEN.neueEtappenTage} required value={tage} onChange={(e) => setTage(e.target.value)} className={EINGABE} />
            </label>
          </div>
          {ort || !name.trim() ? null : (
            <details className="group min-w-0" open={Boolean(position || coordsText) || undefined}>
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                Position auf der Karte, optional
                <ChevronDown className="h-4 w-4 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="mt-2 grid min-w-0 gap-4">
                <div className="flex min-w-0 flex-wrap items-center gap-3">
                  <button type="button" className={NEBENKNOPF} onClick={() => { setCoordsText(null); onKarte() }}><MapPin className="h-4 w-4" aria-hidden="true" />{position ? 'Neu setzen' : 'Auf der Karte setzen'}</button>
                  {position ? <span className="text-meta text-muted-foreground">Gesetzt bei {position.lat.toFixed(2)}°, {position.lng.toFixed(2)}°</span> : null}
                </div>
                <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                  <label className={FELD}>
                    Breitengrad
                    <input inputMode="decimal" placeholder="z. B. 14,35" value={coordsText?.lat ?? position?.lat ?? ''} className={EINGABE}
                      onChange={(e) => { setCoordsText({ lat: e.target.value, lng: coordsText?.lng ?? String(position?.lng ?? '') }); onPosition(null) }} />
                  </label>
                  <label className={FELD}>
                    Längengrad
                    <input inputMode="decimal" placeholder="z. B. 100,57" value={coordsText?.lng ?? position?.lng ?? ''} className={EINGABE}
                      onChange={(e) => { setCoordsText({ lng: e.target.value, lat: coordsText?.lat ?? String(position?.lat ?? '') }); onPosition(null) }} />
                  </label>
                </div>
              </div>
            </details>
          )}
        </fieldset>
      )}
      {status || stale ? (
        <p role="alert" className="text-body text-destructive">{stale ? 'Deine Reise hat sich inzwischen geändert. Öffne «Ziel hinzufügen» bitte noch einmal.' : status}</p>
      ) : null}
      <div className="flex min-w-0 flex-wrap gap-2">
        <button type="submit" className={HAUPTKNOPF} disabled={gesperrt}>{busy ? 'Einen Moment …' : ungewiss ? 'Nochmals prüfen' : preview ? 'Übernehmen' : 'Vorschau ansehen'}</button>
        {ungewiss ? null : preview
          ? <button type="button" className={NEBENKNOPF} disabled={busy} onClick={() => setPreview(null)}>Angaben ändern</button>
          : <button type="button" className={NEBENKNOPF} disabled={busy} onClick={onClose}>Abbrechen</button>}
      </div>
    </form>
  )
}
