'use client'
import * as React from 'react'
import Suchkalender from '@/components/trips/organisieren/auswahl/Suchkalender'
import { useWorkspaceEditSurface, type AenderungBereich } from './TripWorkspaceEditSurface'
import { workspaceEditFocus } from '@/lib/trips/workspace-edit-focus'
import ReiseVariantenVergleich from './ReiseVariantenVergleich'
import { simulierbar, varianteAusprobieren, type VariantenVergleich } from '@/lib/reiseaenderung/simulation/variante'
import ReiseAenderungAuswirkungen from './ReiseAenderungAuswirkungen'
import ReiseAenderungBuchungshinweise from './ReiseAenderungBuchungshinweise'
import ReiseAenderungRuecknahme from './ReiseAenderungRuecknahme'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { manuelleAenderungVorschau, manuelleAenderungUebernehmen } from '@/lib/reiseaenderung/aktionen'
import { manuellVorschau, type ManuelleVorschau } from '@/lib/reiseaenderung/direct/speichern'
import { gastManuellSpeichern } from '@/lib/reiseaenderung/direct/gast'
import { manuellerEntwurf, vorschauKennungen, type ManuellerEntwurf } from '@/lib/reiseaenderung/direct/entwurf'
import { ruecknahmeHinweisVorUebernahme } from '@/lib/reiseaenderung/direct/rueckgaengig'
import { manuelleWaehrungsOptionen, type ManuelleReiseWaehrung } from '@/lib/reiseaenderung/direct/waehrung'
import { tageVerteilen, verteilungsZiele } from '@/lib/reiseaenderung/direct/verteilung'
import { UNGEWISS } from '@/lib/reiseaenderung/direct/bestaetigung'
import { TEMPO_BEZEICHNUNG, INTERESSE_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import { GRENZEN } from '@/lib/trips/schema'
import { etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { TRIP_PACES, TRIP_INTERESTS, type Trip, type TripSource } from '@/types/trips'

const input = 'w-full min-w-0 rounded-xl border border-border bg-card px-3 py-3 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-brand-600 disabled:opacity-60'
const button = 'min-h-12 rounded-full border border-border px-5 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-50'
const probeSeed = '00000000-0000-4000-8000-000000000000'
type Props = { simulation?: boolean; reise: Trip; quelle: TripSource; onGespeichert: (trip?: Trip) => void; onSperre: (busy: boolean) => void; onNeu: () => void }
export default function ReiseAenderungManuell(props: Props) {
  const moeglich = React.useMemo(() => !props.simulation || simulierbar(props.reise), [props.simulation, props.reise])
  if (!moeglich) return <p role="status" className="p-4">Diese Reise ist für den Vergleich zu umfangreich oder enthält widersprüchliche Angaben.</p>
  return <Aenderungsformular {...props} />
}
export function ReiseAenderungPruefbericht({ bericht, vorschau }: { bericht: VariantenVergleich | null; vorschau: ManuelleVorschau }) {
  return <>
    {bericht ? <ReiseVariantenVergleich bericht={bericht} vorschau={vorschau} /> : <p>Der Vergleich über alle Reisebereiche ist für diese Vorschau nicht verfügbar.</p>}
    <ReiseAenderungAuswirkungen vorher={vorschau.vorher} nachher={vorschau.nachher} />
    <ReiseAenderungBuchungshinweise vorher={vorschau.vorher} nachher={vorschau.nachher} />
  </>
}

function Aenderungsformular({ simulation, reise, quelle, onGespeichert, onSperre, onNeu }: Props) {
  const surface = useWorkspaceEditSurface()
  const [gruppe, setGruppe] = React.useState<AenderungBereich>(surface?.bereich ?? 'grunddaten')
  const [basis] = React.useState(reise)
  const ohneZiel = basis.days.filter(d => !d.stageId).length
  const [form, setForm] = React.useState(() => ({
    title: reise.title,
    travellers: String(reise.travellers),
    origin: reise.origin ?? '',
    currency: reise.currency,
    budgetAmount: reise.budgetAmount?.toString() ?? '',
    pace: reise.pace,
    interests: reise.interests,
    travelWish: reise.travelWish ?? '',
    startDate: reise.startDate ?? '',
    duration: String(reise.days.length),
    stages: reise.stages.map(s => ({ id: s.id, days: String(reise.days.filter(d => d.stageId === s.id).length), remove: false })),
    verteilung: reise.stages.map(s => ({ id: s.id, days: String(reise.days.filter(d => d.stageId === s.id).length) })),
  }))
  const [dauerArt, setDauerArt] = React.useState<'gesamt' | 'etappen' | 'verteilen'>(surface?.bereich === 'etappen' && reise.stages.length > 0 ? 'verteilen' : 'gesamt')
  const [vorschau, setVorschau] = React.useState<ManuelleVorschau | null>(null)
  const [bericht, setBericht] = React.useState<VariantenVergleich | null>(null)
  const seedRef = React.useRef<string | null>(null)
  const [pending, setPending] = React.useState(false)
  const [ungewiss, setUngewiss] = React.useState(false)
  const [meldung, setMeldung] = React.useState('')
  const [erfolg, setErfolg] = React.useState<Trip | null>(null)
  const [undoKontext, setUndoKontext] = React.useState<{ vorher: Trip; nachher: Trip } | null>(null)
  const [wiederhergestellt, setWiederhergestellt] = React.useState(false)
  const [versucht, setVersucht] = React.useState(false)
  const alive = React.useRef(true), flight = React.useRef(false), generation = React.useRef(0)
  const root = React.useRef<HTMLDivElement>(null), heading = React.useRef<HTMLHeadingElement>(null), alert = React.useRef<HTMLParagraphElement>(null)
  const source = React.useRef({ id: reise.id, revision: reise.revision, quelle })
  const stale = reise.id !== basis.id || reise.revision !== basis.revision
  React.useEffect(() => { alive.current = true; workspaceEditFocus(root.current?.querySelector<HTMLInputElement>('[data-aenderung-start]') ?? null); return () => { alive.current = false } }, [])
  React.useEffect(() => { source.current = { id: reise.id, revision: reise.revision, quelle } }, [reise.id, reise.revision, quelle])
  React.useLayoutEffect(() => { onSperre(pending || ungewiss); return () => onSperre(false) }, [pending, ungewiss, onSperre])
  React.useEffect(() => {
    if (vorschau || erfolg) workspaceEditFocus(heading.current)
    else workspaceEditFocus(root.current?.querySelector<HTMLElement>('[id^="edit-group-"]:not([hidden]) :is(input, button.reise-datum-trigger):not(:disabled)') ?? null)
  }, [vorschau, erfolg])
  React.useEffect(() => { if (meldung) workspaceEditFocus(alert.current) }, [meldung])

  const eingabe: ManuellerEntwurf = {}
  if (form.title !== basis.title) eingabe.title = form.title
  if (form.travellers !== String(basis.travellers)) eingabe.travellers = form.travellers.trim() === '' ? NaN : Number(form.travellers)
  if (form.origin !== (basis.origin ?? '')) eingabe.origin = form.origin
  if (form.currency !== basis.currency) {
    // Schema allowlist rejects unknown codes; cast only bridges the select string.
    eingabe.currency = form.currency.trim().toUpperCase() as ManuelleReiseWaehrung
    // Existing budget under a new currency must be confirmed explicitly (no silent FX).
    if (basis.budgetAmount != null) {
      eingabe.budgetAmount = form.budgetAmount.trim() === '' ? NaN : Number(form.budgetAmount)
    }
  } else if (form.budgetAmount !== (basis.budgetAmount?.toString() ?? '')) {
    eingabe.budgetAmount = form.budgetAmount.trim() === '' ? NaN : Number(form.budgetAmount)
  }
  if (form.pace !== basis.pace) eingabe.pace = form.pace
  if (JSON.stringify([...form.interests].sort()) !== JSON.stringify([...basis.interests].sort())) eingabe.interests = form.interests
  if (form.travelWish !== (basis.travelWish ?? '')) eingabe.travelWish = form.travelWish
  if (form.startDate !== (basis.startDate ?? '')) eingabe.startDate = form.startDate
  let total = basis.days.length
  const verteilung = form.verteilung.map(v => ({ id: v.id, days: v.days.trim() === '' ? NaN : Number(v.days) }))
  const verteilungsPlan = tageVerteilen(basis, verteilung.map(v => ({ ...v, days: Number.isInteger(v.days) && v.days >= 0 ? v.days : 0 })))
  if (dauerArt === 'gesamt') {
    if (form.duration !== String(basis.days.length)) eingabe.duration = form.duration.trim() === '' ? NaN : Number(form.duration)
  } else if (dauerArt === 'verteilen') {
    eingabe.verteilung = verteilung
  } else {
    eingabe.stages = form.stages.flatMap<NonNullable<ManuellerEntwurf['stages']>[number]>(s => {
      const days = basis.days.filter(d => d.stageId === s.id).length
      const count = s.days.trim() === '' ? NaN : Number(s.days)
      total += (s.remove ? 0 : count) - days
      return s.remove ? [{ id: s.id, remove: true as const }] : count !== days ? [{ id: s.id, days: count }] : []
    })
    eingabe.duration = total
  }
  const tageSortiert = [...basis.days].sort((a, b) => a.dayIndex - b.dayIndex)
  const zielJeTag = verteilungsZiele(basis, verteilung.map(v => ({ ...v, days: Number.isInteger(v.days) && v.days >= 0 ? v.days : 0 })))
  const verteiltSumme = verteilung.reduce((s, v) => s + (Number.isFinite(v.days) ? v.days : 0), 0)
  const bereich = (stageId: string | null) => {
    const stellen = zielJeTag.flatMap((z, i) => z === stageId ? [i] : [])
    const a = tageSortiert[stellen[0] ?? -1], b = tageSortiert[stellen.at(-1) ?? -1]
    if (!a || !b) return null
    const zeitraum = etappenZeitraumAnzeigen(a.dayDate, b.dayDate)
    return `${a.id === b.id ? `Tag ${a.dayIndex}` : `Tag ${a.dayIndex}–${b.dayIndex}`}${zeitraum ? ` · ${zeitraum}` : ''}`
  }
  const verteilungGeaendert = !verteilungsPlan.ok || verteilungsPlan.bloecke.length > 0
  const validation = manuellerEntwurf(basis, eingabe, vorschauKennungen(probeSeed), quelle)
  const errorId = React.useId()
  const invalid = (field: string) => versucht && !validation.ok && validation.feld === field
  const update = (next: typeof form) => { if (flight.current || ungewiss) return; generation.current++; setForm(next); setVorschau(null); setMeldung(''); setVersucht(false) }
  const validGeneration = (own: number) => alive.current && own === generation.current && source.current.id === basis.id && source.current.revision === basis.revision && source.current.quelle === quelle
  const groupHeading = React.useRef<HTMLHeadingElement>(null)
  const selectGroup = (value: typeof gruppe) => { setGruppe(value); requestAnimationFrame(() => workspaceEditFocus(groupHeading.current)) }
  const preview = async (e: React.FormEvent) => {
    e.preventDefault(); setVersucht(true)
    if (flight.current || stale) return
    if (!validation.ok) {
      if (['title', 'travellers', 'origin', 'currency', 'budgetAmount', 'pace', 'interests', 'travelWish'].includes(validation.feld)) setGruppe('grunddaten')
      else if (validation.feld === 'startDate' || validation.feld === 'duration') setGruppe('zeitraum')
      else if (validation.feld === 'stages' || validation.feld === 'verteilung') setGruppe('etappen')
      requestAnimationFrame(() => workspaceEditFocus(root.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? document.getElementById(errorId)))
      return
    }
    flight.current = true; setPending(true); setMeldung('')
    const own = ++generation.current
    try {
      const seed = seedRef.current ??= crypto.randomUUID()
      if (simulation) {
        const result = await varianteAusprobieren(basis, eingabe, seed, quelle)
        if (!validGeneration(own)) return
        if (!result.ok) setMeldung(result.meldung)
        else { setVorschau(result.vorschau); setBericht(result.bericht) }
        return
      }
      const result = quelle === 'guest' ? await manuellVorschau(basis, eingabe, seed)
        : await manuelleAenderungVorschau({ tripId: basis.id, basisRevision: basis.revision, seed, eingabe })
      if (!validGeneration(own)) return
      if (!result.ok) setMeldung(result.meldung)
      else {
        const vergleich = await varianteAusprobieren(result.vorschau.vorher, eingabe, seed, quelle)
        if (!validGeneration(own)) return
        setBericht(vergleich.ok && vergleich.vorschau.anfrage.hash === result.vorschau.anfrage.hash ? vergleich.bericht : null)
        setVorschau(result.vorschau)
      }
    } catch { if (validGeneration(own)) setMeldung('Die Vorschau ist gerade nicht verfügbar. Deine Eingaben bleiben erhalten.') }
    finally { flight.current = false; if (alive.current) setPending(false) }
  }
  const save = async (nurPruefen = false) => {
    if (!vorschau || flight.current || stale || (simulation && (!bericht || bericht.begrenzt))) return
    flight.current = true; setPending(true); setMeldung('')
    const own = ++generation.current
    try {
      const request = { ...vorschau.anfrage, nurPruefen }
      const result = quelle === 'guest' ? await gastManuellSpeichern(request) : await manuelleAenderungUebernehmen(request)
      if (!validGeneration(own)) return
      if (!result.ok) { setMeldung(result.meldung); setUngewiss(result.art === 'ungewiss' || (ungewiss && result.art === 'unverfuegbar')); return }
      setUngewiss(false)
      setErfolg(result.reise)
      setUndoKontext({ vorher: vorschau.vorher, nachher: result.reise })
      setWiederhergestellt(false)
      setVorschau(null)
      onGespeichert(result.reise)
    } catch { if (validGeneration(own)) { setMeldung(UNGEWISS); setUngewiss(true) } }
    finally { flight.current = false; if (alive.current) setPending(false) }
  }
  if (erfolg) return <div ref={root} className="mt-5 grid gap-4 rounded-card bg-card p-5 sm:p-7">
    <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold text-foreground outline-none sm:text-xl">{wiederhergestellt ? 'Änderung rückgängig gemacht' : 'Änderung gespeichert und bestätigt'}</h2>
    <p role="status">„{erfolg.title}“ wurde erneut aus {quelle === 'guest' ? 'diesem Browserspeicher' : 'deinem Konto'} gelesen. Der Arbeitsbereich zeigt den bestätigten Stand mit {erfolg.days.length} {erfolg.days.length === 1 ? 'Tag' : 'Tagen'}.</p>
    {undoKontext && <ReiseAenderungRuecknahme
      vorher={undoKontext.vorher} nachher={undoKontext.nachher} quelle={quelle}
      onBeschaeftigt={setPending}
      onGespeichert={graph => { setErfolg(graph); setWiederhergestellt(true); onGespeichert(graph) }}
    />}
    <div className="flex flex-wrap gap-3">{surface && <button type="button" className={`${button} bg-primary text-primary-foreground`} onClick={surface.close}>Zur gespeicherten Reise</button>}<button type="button" className={button} onClick={onNeu}>Weitere Änderung vorbereiten</button></div>
  </div>
  return <div ref={root} data-aenderung-sperre={pending || ungewiss ? 'true' : 'false'} className="mt-5 min-w-0 [overflow-wrap:anywhere] rounded-card border border-border bg-card p-4 sm:p-5 [&_p]:max-w-prose">
    <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold text-foreground outline-none sm:text-xl">{vorschau ? 'Auswirkungen prüfen' : simulation ? 'Änderung ausprobieren' : 'Reise direkt bearbeiten'}</h2>
    <p className="mt-2 text-sm leading-6">{vorschau ? 'Noch nicht gespeichert. Prüfe alle Auswirkungen, bevor du bestätigst.' : simulation ? 'Probiere Änderungen an deinem Reiseplan aus. Deine Reise bleibt bis zur ausdrücklichen Übernahme gespeichert, wie sie ist.' : 'Wähle einen Bereich. Du kannst mehrere Bereiche vor der Vorschau ändern.'}</p>
    {stale && <p role="alert" className="mt-4 text-destructive">Die Reise hat sich inzwischen geändert. Deine Eingaben bleiben sichtbar; diese Vorschau kann nicht mehr übernommen werden. <button className={button} disabled={pending} onClick={onNeu}>Aktuellen Stand laden und neu beginnen</button></p>}
    {pending && <p role="status" className="mt-4">{vorschau ? 'Speicherung wird geprüft …' : 'Vorschau wird vorbereitet …'}</p>}
    {meldung && <p ref={alert} tabIndex={-1} role="alert" className="mt-4 text-destructive [overflow-wrap:anywhere]">{meldung}</p>}
    {vorschau ? <div className="mt-5 grid gap-5">
      <ReiseAenderungPruefbericht bericht={bericht} vorschau={vorschau} />
      {(() => {
        const hinweis = ruecknahmeHinweisVorUebernahme(vorschau.vorher, vorschau.nachher, quelle, vorschau.anfrage.seed)
        return hinweis
          ? <p role="status" data-ruecknahme-einschraenkung="" className="rounded-card border border-border bg-muted p-4 text-sm leading-6">{hinweis}</p>
          : null
      })()}
      <div className="flex flex-wrap gap-3">
        <button className={button} disabled={pending || ungewiss} onClick={() => { generation.current++; setVorschau(null); setMeldung('') }}>{simulation ? 'Weiter ausprobieren' : 'Zurück zur Eingabe'}</button>
        {simulation && !ungewiss && <><button type="button" className={button} disabled={pending || stale} onClick={onNeu}>Variante zurücksetzen</button>
          <button type="button" className={button} disabled={pending} onClick={surface?.close ?? onNeu}>Verwerfen</button></>}
        {ungewiss && <button className={button} disabled={pending || stale} onClick={() => void save(true)}>Ergebnis erneut prüfen</button>}
        <button className={`${button} bg-primary text-primary-foreground`} disabled={pending || stale || (simulation && (!bericht || bericht.begrenzt))} onClick={() => void save()}>{ungewiss ? 'Dieselbe Änderung erneut übernehmen' : simulation ? 'Änderungen übernehmen' : 'Änderung ausdrücklich übernehmen'}</button>
      </div>
    </div> : <form aria-label="Reise direkt bearbeiten" aria-busy={pending} onSubmit={preview} noValidate className="mt-5 grid min-w-0 gap-5">
      <fieldset disabled={pending || stale} className="grid min-w-0 gap-5">
        <legend className="sr-only">Reisedaten bearbeiten</legend>
        <div aria-label="Bearbeitungsbereiche" className="grid min-w-0 grid-cols-3 gap-2">
          {(['grunddaten', 'zeitraum', 'etappen'] as const).map((value, index) => <button key={value} type="button" aria-label={`${index + 1}. ${value === 'grunddaten' ? 'Grunddaten' : value === 'zeitraum' ? 'Zeitraum' : 'Etappen'}`} aria-current={gruppe === value ? 'step' : undefined} aria-controls={`edit-group-${value}`} onClick={() => selectGroup(value)} className={`min-h-11 min-w-0 rounded-card border px-1 py-3 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-brand-600 disabled:opacity-50 ${gruppe === value ? 'border-transparent bg-primary text-primary-foreground' : 'border-border bg-muted text-foreground'}`}><span aria-hidden="true" className="block text-xs opacity-80">{index + 1}</span>{value === 'grunddaten' ? 'Grunddaten' : value === 'zeitraum' ? 'Zeitraum' : 'Etappen'}</button>)}
        </div>
        <h3 ref={groupHeading} tabIndex={-1} className="text-base font-semibold text-foreground outline-none">{gruppe === 'grunddaten' ? 'Grunddaten' : gruppe === 'zeitraum' ? 'Zeitraum' : 'Vorhandene Etappen'}</h3>
        <div id="edit-group-grunddaten" hidden={gruppe !== 'grunddaten'} inert={gruppe !== 'grunddaten'} className={gruppe === 'grunddaten' ? 'grid min-w-0 gap-5' : undefined}>
        <label className="grid min-w-0 grid-cols-1 gap-2">Reisetitel<input data-aenderung-start className={input} value={form.title} maxLength={GRENZEN.titel} aria-invalid={invalid('title')} aria-describedby={invalid('title') ? errorId : undefined} onChange={e => update({ ...form, title: e.target.value })} /></label>
        <div className="grid min-w-0 items-start gap-5 sm:grid-cols-2">
          <label className="grid min-w-0 grid-cols-1 gap-2">Reisendenzahl<input className={input} type="number" inputMode="numeric" min="1" max={GRENZEN.reisende} value={form.travellers} aria-invalid={invalid('travellers')} aria-describedby={invalid('travellers') ? errorId : undefined} onChange={e => update({ ...form, travellers: e.target.value })} /><span className="text-xs leading-5">Anzahl der Personen auf dieser Reise. Höchstens {GRENZEN.reisende}.</span></label>
          <label className="grid min-w-0 grid-cols-1 gap-2">Abreiseort<input className={input} value={form.origin} maxLength={GRENZEN.ort} aria-invalid={invalid('origin')} aria-describedby={invalid('origin') ? errorId : undefined} onChange={e => update({ ...form, origin: e.target.value })} /><span className="text-xs leading-5">Freitext für den Abreiseort. Ein gesetzter Ort kann hier ersetzt, nicht geleert werden. Eine Katalogzuordnung entfällt bei manueller Änderung.</span></label>
        </div>
        <div className="grid min-w-0 items-start gap-5 sm:grid-cols-2">
          <label className="grid min-w-0 grid-cols-1 gap-2">Währung<select className={input} value={form.currency} aria-invalid={invalid('currency')} aria-describedby={invalid('currency') ? errorId : 'currency-hinweis'} onChange={e => update({ ...form, currency: e.target.value })}>{manuelleWaehrungsOptionen(basis.currency).map(code => <option key={code} value={code}>{code}</option>)}</select><span id="currency-hinweis" className="text-xs leading-5">Budgetwährung der Reise (CHF, EUR, USD oder GBP). Vorhandene Planpunktpreise und ihre Währungen werden nicht umgerechnet. Bei bestehendem Budgetziel muss der Betrag unter der neuen Währung ausdrücklich bestätigt werden.</span></label>
          <label className="grid min-w-0 grid-cols-1 gap-2">Budgetziel ({form.currency || basis.currency})<input className={input} type="number" min="0" max="1000000" step="0.01" value={form.budgetAmount} aria-invalid={invalid('budgetAmount')} aria-describedby={invalid('budgetAmount') ? errorId : undefined} onChange={e => update({ ...form, budgetAmount: e.target.value })} /><span className="text-xs leading-5">Dein Zielbetrag in der gewählten Währung; kein gebuchter Gesamtpreis und keine Umrechnung. Ein gesetztes Budget kann hier ersetzt, nicht geleert werden.</span></label>
        </div>
        <label className="grid min-w-0 grid-cols-1 gap-2">Reisetempo<select className={input} value={form.pace} onChange={e => update({ ...form, pace: e.target.value as Trip['pace'] })}>{TRIP_PACES.map(p => <option key={p} value={p}>{TEMPO_BEZEICHNUNG[p].titel}</option>)}</select></label>
        <details open={invalid('travelWish') || invalid('interests') || undefined} className="min-w-0 rounded-xl border border-border p-3"><summary className="min-h-11 cursor-pointer py-3 font-semibold focus-visible:ring-2 focus-visible:ring-brand-600">Interessen und Reisewunsch</summary><div className="mt-3 grid min-w-0 gap-5">
        <fieldset><legend className="mb-2">Interessen</legend><div className="flex flex-wrap gap-2">{TRIP_INTERESTS.map(i => <label key={i} className="flex min-h-11 items-center gap-2 rounded-xl border border-border px-3"><input type="checkbox" checked={form.interests.includes(i)} onChange={e => update({ ...form, interests: e.target.checked ? [...form.interests, i] : form.interests.filter(v => v !== i) })} />{INTERESSE_BEZEICHNUNG[i]}</label>)}</div></fieldset>
        <label className="grid min-w-0 grid-cols-1 gap-2">Reisewunsch<textarea className={input} rows={3} maxLength={GRENZEN.reisewunsch} value={form.travelWish} aria-invalid={invalid('travelWish')} aria-describedby={invalid('travelWish') ? errorId : undefined} onChange={e => update({ ...form, travelWish: e.target.value })} /><span className="text-xs">Ein vorhandener Reisewunsch kann hier durch einen nichtleeren Text ersetzt werden.</span></label>
        </div></details>
        </div>
        <div id="edit-group-zeitraum" hidden={gruppe !== 'zeitraum'} inert={gruppe !== 'zeitraum'} className={gruppe === 'zeitraum' ? 'grid min-w-0 gap-5' : undefined}>
        <div className="grid min-w-0 grid-cols-1 gap-2"><Suchkalender start={form.startDate} ende="" startLabel="Reisebeginn" endeLabel="" einzeln
          min="1900-01-01" max="9999-12-31" minTage={0} disabled={pending || stale || ungewiss}
          startFehler={invalid('startDate')} startBeschrieben={invalid('startDate') ? errorId : undefined}
          kontext="Deine Reise" setzen={wert => update({ ...form, startDate: wert })} />
          <p className="text-xs">Kalenderdatum. Geschützte Buchungstermine bleiben fest. Ein gesetztes Datum kann hier nicht geleert werden.</p></div>
        <label className="grid min-w-0 grid-cols-1 gap-2">Dauer bearbeiten<select className={input} value={dauerArt} onChange={e => { generation.current++; setDauerArt(e.target.value as typeof dauerArt); setVersucht(false) }}><option value="gesamt">Gesamtdauer</option><option value="etappen">Dauer der bestehenden Etappen</option>{basis.stages.length > 0 && <option value="verteilen">Tage auf Ziele verteilen (Dauer bleibt)</option>}</select></label>
        {dauerArt === 'gesamt' ? <label className="grid min-w-0 grid-cols-1 gap-2">Gesamtdauer in Tagen<input type="number" min="1" max={GRENZEN.reisetageJeReise} className={input} value={form.duration} aria-invalid={invalid('duration')} aria-describedby={invalid('duration') ? errorId : undefined} onChange={e => update({ ...form, duration: e.target.value })} /><span className="text-xs leading-5">Verlängern fügt am Ende Tage hinzu. Beim Verkürzen entfallen die letzten Reisetage. Ihre Planpunkte bleiben ohne Tageszuordnung erhalten. Höchstens 30 Tage Unterschied je Änderung.</span></label>
          : <p className="text-sm leading-6">{dauerArt === 'verteilen' ? `Die Reise bleibt ${basis.days.length} ${basis.days.length === 1 ? 'Tag' : 'Tage'}. Wie viele davon du an welchem Ziel bist, legst du bei den Etappen fest.` : 'Die Dauer wird über die Etappen bestimmt.'} <button type="button" className={button} onClick={() => selectGroup('etappen')}>Etappen bearbeiten</button></p>}
        </div>
        <div id="edit-group-etappen" hidden={gruppe !== 'etappen'} inert={gruppe !== 'etappen'} className={gruppe === 'etappen' ? 'grid min-w-0 gap-5' : undefined}>
          <p className="text-sm leading-6">Verteile die vorhandenen Tage auf deine Ziele, ändere die Dauer einzelner Etappen oder entferne eine Etappe. Geschützte Buchungen bleiben erhalten. Die Vorschau zeigt alle Folgen.</p>
          {ohneZiel > 0 && <p className="text-sm leading-6">{ohneZiel === 1 ? '1 Reisetag ist' : `${ohneZiel} Reisetage sind`} noch keinem Ziel zugeordnet. {basis.stages.length > 0 ? `Mit «Tage auf Ziele verteilen» ordnest du ${ohneZiel === 1 ? 'ihn' : 'sie'} zu, ohne dass die Reise länger wird.` : `${ohneZiel === 1 ? 'Er bleibt' : 'Sie bleiben'} bestehen und ${ohneZiel === 1 ? 'zählt' : 'zählen'} zur Gesamtdauer.`}</p>}
          <fieldset className="grid min-w-0 gap-2"><legend className="mb-1 font-semibold">Was möchtest du an den Etappen ändern?</legend>
            {([['gesamt', 'Nichts an den Etappen ändern', null],
              ...(basis.stages.length > 0 ? [['verteilen', 'Tage auf Ziele verteilen', `Die Reise bleibt ${basis.days.length} ${basis.days.length === 1 ? 'Tag' : 'Tage'}. Du legst fest, wie viele davon du an jedem Ziel bist.`] as const] : []),
              ['etappen', 'Dauer über Etappen bearbeiten', 'Die Reise wird dabei länger oder kürzer. Du kannst auch eine Etappe entfernen.']] as const).map(([wert, titel, hilfe]) =>
              <div key={wert} className="grid min-w-0 gap-1"><label className="flex min-h-11 items-center gap-3"><input type="radio" name="etappen-art" value={wert} checked={dauerArt === wert} aria-describedby={hilfe ? `etappen-art-${wert}` : undefined} onChange={() => { generation.current++; setDauerArt(wert); setVorschau(null); setMeldung(''); setVersucht(false) }} />{titel}</label>{hilfe && <p id={`etappen-art-${wert}`} className="pl-8 text-xs leading-5">{hilfe}</p>}</div>)}
          </fieldset>
          {dauerArt === 'verteilen' && <fieldset className="grid min-w-0 gap-3 rounded-card border border-border p-4"><legend className="max-w-full px-1 font-semibold">Tage auf Ziele verteilen</legend>
            <p className="text-sm leading-6">Die Tage werden in der Reihenfolge deiner Ziele vergeben. Tage, die du keinem Ziel gibst, bleiben am Ende ohne Ziel. Es entstehen keine neuen Tage, und Planpunkte bleiben an ihrem Tag.</p>
            {basis.stages.map(s => { const d = form.verteilung.find(v => v.id === s.id)!; const b = bereich(s.id); return <div key={s.id} className="grid min-w-0 gap-1"><label className="grid min-w-0 grid-cols-1 gap-2">Tage für Ziel {s.position}: {gespeicherteEtappeAnzeigen(s)}<input className={input} type="number" inputMode="numeric" min="0" max={basis.days.length} value={d.days} aria-invalid={invalid('verteilung')} aria-describedby={invalid('verteilung') ? errorId : `verteilung-${s.id}`} onChange={e => update({ ...form, verteilung: form.verteilung.map(v => v.id === s.id ? { ...v, days: e.target.value } : v) })} /></label><p id={`verteilung-${s.id}`} className="text-xs leading-5">{b ?? 'Keine Tage'}</p></div> })}
            <p role="status" aria-live="polite" className="text-sm font-semibold text-foreground">Verteilt: {verteiltSumme} von {basis.days.length} {basis.days.length === 1 ? 'Tag' : 'Tagen'}{verteiltSumme < basis.days.length ? ` · ${basis.days.length - verteiltSumme} ohne Ziel (${bereich(null) ?? ''})` : ''}</p>
          </fieldset>}
          {dauerArt !== 'verteilen' && <fieldset disabled={dauerArt !== 'etappen'} className="grid min-w-0 gap-3"><legend className="sr-only">Etappendauer und Entfernung</legend><p>Ergebnis der Etappen: {Number.isFinite(total) ? total : '—'} {total === 1 ? 'Tag' : 'Tage'} insgesamt.</p>{basis.stages.map(s => { const d = form.stages.find(v => v.id === s.id)!; return <fieldset key={s.id} className="grid min-w-0 gap-3 rounded-card border border-border p-4"><legend className="max-w-full px-1 font-semibold [overflow-wrap:anywhere]">Etappe {s.position}: {gespeicherteEtappeAnzeigen(s)}</legend><p className="text-sm">Bisher {etappenZeitraumAnzeigen(s.arrivalDate, s.departureDate) ?? 'Zeitraum offen'}</p><label className="grid min-w-0 grid-cols-1 gap-2">Tage für Etappe {s.position}<input className={input} type="number" min="1" max={GRENZEN.reisetageJeReise} disabled={d.remove} value={d.days} aria-invalid={invalid('stages')} aria-describedby={invalid('stages') ? errorId : undefined} onChange={e => update({ ...form, stages: form.stages.map(v => v.id === s.id ? { ...v, days: e.target.value } : v) })} /></label><label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={d.remove} onChange={e => update({ ...form, stages: form.stages.map(v => v.id === s.id ? { ...v, remove: e.target.checked } : v) })} />Etappe {s.position} entfernen</label></fieldset> })}</fieldset>}
        </div>
      </fieldset>
      {versucht && !validation.ok && <p id={errorId} tabIndex={-1} role="alert" className="text-destructive">{validation.meldung}</p>}
      <p role="status" className="text-sm text-foreground">{Object.keys(eingabe).some(k => k !== 'stages' && k !== 'duration' && k !== 'verteilung') || (dauerArt === 'etappen' ? !!eingabe.stages?.length : dauerArt === 'verteilen' ? verteilungGeaendert : 'duration' in eingabe) ? 'Entwurf · noch nicht gespeichert' : 'Bisher keine Eingaben geändert'}</p>
      <div className="flex flex-wrap gap-3"><button type="button" className={button} disabled={pending} onClick={onNeu}>{simulation ? 'Variante zurücksetzen' : 'Eingaben verwerfen'}</button>{simulation && <button type="button" className={button} disabled={pending} onClick={surface?.close ?? onNeu}>Verwerfen</button>}<button type="submit" className={`${button} bg-primary text-primary-foreground`} disabled={pending || stale}>Auswirkungen ansehen</button></div>
    </form>}
  </div>
}
