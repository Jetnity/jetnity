import { createRoot } from 'react-dom/client'
import { useMemo, useState } from 'react'
import {
  AT_V1_S1_TEST_NOW,
  boundAtV1S1Evidence,
} from './decision'
import {
  AT_V1_S1_ISOLATED_ACCESS,
  presentAtV1S1Surfaces,
  type AtV1S1Presentation,
} from './presentation'
import { AT_V1_S1_UNCONFIRMED_SCOPE } from './scope'

const params = new URLSearchParams(location.search)
const thema = params.get('theme') === 'dark' ? 'dark' : 'light'
if (params.get('font') === '200') document.documentElement.style.fontSize = '200%'

type FormState = {
  documentType: string
  documentValidity: string
  purpose: string
  stay: string
  route: string
  visaOnly: boolean
  confirmDocument: boolean
  confirmPurpose: boolean
  confirmStay: boolean
  confirmRoute: boolean
}

const LEER: FormState = {
  documentType: AT_V1_S1_UNCONFIRMED_SCOPE.documentType,
  documentValidity: AT_V1_S1_UNCONFIRMED_SCOPE.documentValidity,
  purpose: AT_V1_S1_UNCONFIRMED_SCOPE.purpose,
  stay: AT_V1_S1_UNCONFIRMED_SCOPE.stay,
  route: AT_V1_S1_UNCONFIRMED_SCOPE.route,
  visaOnly: AT_V1_S1_UNCONFIRMED_SCOPE.visaOnly,
  confirmDocument: AT_V1_S1_UNCONFIRMED_SCOPE.confirmations.document,
  confirmPurpose: AT_V1_S1_UNCONFIRMED_SCOPE.confirmations.purpose,
  confirmStay: AT_V1_S1_UNCONFIRMED_SCOPE.confirmations.stay,
  confirmRoute: AT_V1_S1_UNCONFIRMED_SCOPE.confirmations.route,
}

function SurfaceCard({
  heading,
  view,
}: {
  heading: string
  view: AtV1S1Presentation
}) {
  return (
    <section
      data-at-v1-s1-surface={view.surface}
      data-at-v1-s1-status={view.status}
      className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5"
    >
      <p className="text-sm font-semibold text-muted-foreground">{heading}</p>
      <h2 className="mt-2 text-xl font-semibold text-foreground">{view.title}</h2>
      <p className="mt-2 text-sm leading-6 text-foreground">{view.message}</p>
      {view.statement ? <p className="mt-3 text-base leading-7 text-foreground">{view.statement}</p> : null}
      {view.checkedAt ? <p className="mt-3 text-sm text-muted-foreground">Geprüft am {view.checkedAt}</p> : null}
      {view.validityNotice ? <p className="mt-2 text-sm leading-6 text-muted-foreground">{view.validityNotice}</p> : null}
      {view.officialSources ? (
        <ul className="mt-3 grid min-w-0 gap-1 text-sm">
          {view.officialSources.map(href => (
            <li key={href} className="min-w-0">
              <a className="break-all underline" href={href}>{href}</a>
            </li>
          ))}
        </ul>
      ) : null}
      {view.testDataMark ? (
        <p className="mt-3 text-sm font-semibold text-foreground">{view.testDataMark}</p>
      ) : null}
    </section>
  )
}

function IsolatedHarness() {
  const [form, setForm] = useState<FormState>(LEER)
  const views = useMemo(() => presentAtV1S1Surfaces(
    {
      citizenshipCountryCodes: ['CH'],
      destinationCountryCode: 'AT',
      documentType: form.documentType,
      documentValidity: form.documentValidity,
      purpose: form.purpose,
      stay: form.stay,
      route: form.route,
      visaOnly: form.visaOnly,
      confirmations: {
        document: form.confirmDocument,
        purpose: form.confirmPurpose,
        stay: form.confirmStay,
        route: form.confirmRoute,
      },
    },
    boundAtV1S1Evidence(),
    new Date(AT_V1_S1_TEST_NOW),
    AT_V1_S1_ISOLATED_ACCESS,
  ), [form])

  return (
    <div className="workspace-shell min-h-screen bg-background text-foreground" data-workspace-theme={thema} data-at-v1-s1-harness>
      <main className="mx-auto grid w-full min-w-0 max-w-5xl gap-5 px-4 py-6 sm:px-6">
        <header className="grid gap-2">
          <p className="text-sm font-semibold text-muted-foreground">Isolierter Testharness, RESEARCH_ONLY</p>
          <h1 className="text-2xl font-semibold sm:text-3xl">Offline-Durchstich CH→AT</h1>
          <p className="text-sm leading-6 text-muted-foreground">
            Nur Visumpflicht. Testdaten und kontrollierte Testzeit {AT_V1_S1_TEST_NOW}. Keine Kundenauskunft und keine produktive Anzeige.
          </p>
        </header>

        <form className="grid gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5" onSubmit={event => event.preventDefault()}>
          <p className="text-sm leading-6">
            Bestätige Dokument, Zweck, Dauer und Einreiseweg ausdrücklich. Nichts ist vorausgewählt.
          </p>
          <label className="grid gap-1 text-sm" htmlFor="at-v1-s1-dokument">
            Dokument
            <select
              id="at-v1-s1-dokument"
              className="min-h-11 rounded-xl border border-input bg-background px-3"
              value={form.documentType}
              onChange={event => setForm(current => ({ ...current, documentType: event.target.value }))}
            >
              <option value="">Bitte wählen</option>
              <option value="swiss_passport">Schweizer Reisepass</option>
              <option value="identity_card">Personalausweis</option>
              <option value="diplomatic_passport">Diplomatenpass</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm" htmlFor="at-v1-s1-gueltigkeit">
            Gültigkeit
            <select
              id="at-v1-s1-gueltigkeit"
              className="min-h-11 rounded-xl border border-input bg-background px-3"
              value={form.documentValidity}
              onChange={event => setForm(current => ({ ...current, documentValidity: event.target.value }))}
            >
              <option value="">Bitte wählen</option>
              <option value="valid">Gültig</option>
              <option value="invalid">Ungültig</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm" htmlFor="at-v1-s1-zweck">
            Reisezweck
            <select
              id="at-v1-s1-zweck"
              className="min-h-11 rounded-xl border border-input bg-background px-3"
              value={form.purpose}
              onChange={event => setForm(current => ({ ...current, purpose: event.target.value }))}
            >
              <option value="">Bitte wählen</option>
              <option value="tourism">Tourismus</option>
              <option value="work">Arbeit</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm" htmlFor="at-v1-s1-aufenthalt">
            Aufenthalt
            <select
              id="at-v1-s1-aufenthalt"
              className="min-h-11 rounded-xl border border-input bg-background px-3"
              value={form.stay}
              onChange={event => setForm(current => ({ ...current, stay: event.target.value }))}
            >
              <option value="">Bitte wählen</option>
              <option value="up_to_three_months">Bis drei Monate</option>
              <option value="over_three_months">Über drei Monate</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm" htmlFor="at-v1-s1-einreiseweg">
            Einreiseweg
            <select
              id="at-v1-s1-einreiseweg"
              className="min-h-11 rounded-xl border border-input bg-background px-3"
              value={form.route}
              onChange={event => setForm(current => ({ ...current, route: event.target.value }))}
            >
              <option value="">Bitte wählen</option>
              <option value="direct_entry">Direkte Einreise</option>
              <option value="transit">Transit</option>
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={form.visaOnly}
              onChange={event => setForm(current => ({ ...current, visaOnly: event.target.checked }))}
            />
            Nur Visumpflicht prüfen
          </label>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={form.confirmDocument}
              onChange={event => setForm(current => ({ ...current, confirmDocument: event.target.checked }))}
            />
            Dokument bestätigt
          </label>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={form.confirmPurpose}
              onChange={event => setForm(current => ({ ...current, confirmPurpose: event.target.checked }))}
            />
            Zweck bestätigt
          </label>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={form.confirmStay}
              onChange={event => setForm(current => ({ ...current, confirmStay: event.target.checked }))}
            />
            Dauer bestätigt
          </label>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={form.confirmRoute}
              onChange={event => setForm(current => ({ ...current, confirmRoute: event.target.checked }))}
            />
            Einreiseweg bestätigt
          </label>
        </form>

        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <SurfaceCard heading="/einreise" view={views.einreise} />
          <SurfaceCard heading="Workspace «Einreise & Visum»" view={views.workspace} />
        </div>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<IsolatedHarness />)
