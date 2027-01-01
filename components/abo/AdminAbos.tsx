'use client'

import { useState } from 'react'
import { datum, INTERVALL, STATUS, ZAHLUNG, type AdminAnzeige } from '@/lib/jetnity-pro/ansicht'
import type { Ladung } from '@/lib/admin/ladezustand'

const feld = 'mt-1 block min-h-11 w-full min-w-0 rounded-control border border-input bg-background px-3 text-base'
const gruende: Record<string, string> = {
  HERKUNFT: 'Signatur', EREIGNIS: 'Ereignisformat', EVIDENZ: 'Anbieterstand',
  ZUORDNUNG: 'Zuordnung', WIDERSPRUCH: 'Widerspruch', PERSISTENZ: 'Speicherung',
}

function Filter({ name, werte, wert, setzen }: {
  name: string; werte: Record<string, string>; wert: string; setzen: (wert: string) => void
}) {
  return <label className="min-w-0 text-sm">{name}
    <select className={feld} value={wert} onChange={e => setzen(e.target.value)}>
      <option value="">Alle</option>
      {Object.entries(werte).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>
}

export default function AdminAbos({ stand }: { stand: Ladung<AdminAnzeige> | null }) {
  const [suche, suchen] = useState('')
  const [status, setStatus] = useState('')
  const [intervall, setIntervall] = useState('')
  const [zahlung, setZahlung] = useState('')
  const daten = stand?.daten
  const treffer = daten?.abos.filter(a =>
    a.konto.includes(suche.trim().toLowerCase()) &&
    (!status || (status === 'auslaufend' ? a.auslaufend : a.status === status)) &&
    (!intervall || (a.intervall ?? 'unklar') === intervall) &&
    (!zahlung || a.zahlung === zahlung),
  )
  return (
    <section className="min-w-0 space-y-4 rounded-card border border-border bg-card p-4 text-foreground shadow-card sm:p-6" aria-labelledby="abo-titel">
      <h2 id="abo-titel" className="text-title">Jetnity Pro · Abos</h2>
      {!stand && <p className="text-muted-foreground">Die Abo-Übersicht und die Webhook-Diagnose sind nicht freigeschaltet.</p>}
      {stand?.fehler && <p role="alert">{stand.fehler.meldung}</p>}
      {daten && treffer && <>
        <div className="space-y-1 rounded-control bg-muted p-4">
          <h3 className="font-semibold">Webhook-Fehler im Prüfzeitraum</h3>
          {daten.fehler.length === 0 && <p>Keine Fehler erfasst.</p>}
          {daten.fehler.map(f => <p key={f.grund}>{gruende[f.grund]} · {f.anzahl}</p>)}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="min-w-0 text-sm">Konto suchen
            <input className={feld} type="search" placeholder="Konto-ID" value={suche} onChange={e => suchen(e.target.value)} />
          </label>
          <Filter name="Abo-Status" werte={{ ...STATUS, auslaufend: 'Auslaufend' }} wert={status} setzen={setStatus} />
          <Filter name="Abrechnung" werte={{ ...INTERVALL, unklar: 'Unklar' }} wert={intervall} setzen={setIntervall} />
          <Filter name="Zahlung" werte={ZAHLUNG} wert={zahlung} setzen={setZahlung} />
        </div>
        <p role="status">{!daten.abos.length ? 'Keine Abos erfasst.' : !treffer.length ? 'Keine passenden Abos.' : treffer.length + ' von ' + daten.abos.length + ' Abos'}</p>
        <ul className="divide-y divide-border">
          {treffer.map((a, i) => <li key={i} className="grid gap-2 py-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <span className="[overflow-wrap:anywhere]">{a.konto}</span>
            <strong>{STATUS[a.status]}{a.auslaufend && ' · Auslaufend'}</strong>
            <span>{a.intervall ? INTERVALL[a.intervall] : 'Intervall unklar'} · {datum(a.ab)} – {datum(a.bis)}</span>
            <span>Zahlung · {ZAHLUNG[a.zahlung]}</span>
          </li>)}
        </ul>
      </>}
    </section>
  )
}
