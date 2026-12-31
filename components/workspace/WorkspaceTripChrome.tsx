'use client'

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { LayoutDashboard, Route, BriefcaseBusiness, ClipboardCheck, BookUser, Map as MapIcon, StickyNote, Wallet } from 'lucide-react'
import Reisetage from '@/components/trips/reiseplan/Reisetage'
import TripWorkspaceModeNavigation from '@/components/trips/TripWorkspaceModeNavigation'
import { WORKSPACE_ANSICHTEN, WORKSPACE_ANSICHT_LABEL, type WorkspaceAnsicht } from '@/lib/trips/workspace-mode'
import type { Trip } from '@/types/trips'
import { useWorkspaceShell } from './WorkspaceContext'

const ICONS = { uebersicht: LayoutDashboard, plan: Route, organisieren: BriefcaseBusiness, vorbereitung: ClipboardCheck, einreise: BookUser }

export function WorkspacePortal({ children }: { children: ReactNode }) {
  const shell = useWorkspaceShell()
  const target = shell?.actions
  return target ? createPortal(children, target) : children
}

/**
 * Navigation einer geöffneten Reise. Ab 64 rem die Seitenleiste mit den Reisetagen, darunter die
 * untere Leiste: einspaltig Plan, Karte und «Organisieren», neben der Karte alle fünf Ansichten.
 */
export default function WorkspaceTripChrome({ ansicht, kompakt, detailOffen, onWechsel, reise, tagId, onTag, onBereich, karte, breit }: {
  ansicht: WorkspaceAnsicht
  kompakt: boolean
  detailOffen: boolean
  onWechsel: (ansicht: WorkspaceAnsicht, tastatur: boolean) => void
  reise: Trip
  tagId: string | null
  onTag: (tagId: string, tastatur: boolean) => void
  onBereich: (bereich: 'budget' | 'notizen') => void
  /** `null`, wenn die Karte schon daneben steht oder es keine gibt. */
  karte: { offen: boolean; onOeffnen: () => void } | null
  breit: boolean
}) {
  const shell = useWorkspaceShell()
  const bottomRef = useRef<HTMLElement>(null)
  const [flow, setFlow] = useState(false)
  /** Nur wenn die Leiste wegen Breite, Höhe oder Tastatur im Fluss steht, nicht wegen grosser Schrift. */
  const [raster, setRaster] = useState<'zwei' | 'fuenf' | null>(null)

  useEffect(() => {
    if (!shell?.mobile) return
    const root = document.documentElement
    const before = root.style.getPropertyValue('--ux-u1a-nav-offset')
    const beforeNav = root.style.getPropertyValue('--workspace-bottom-nav-hoehe')
    const previousPadding = root.style.scrollPaddingBottom
    const measure = () => {
      const font = parseFloat(getComputedStyle(root).fontSize)
      const keyboard = window.visualViewport && window.visualViewport.height < window.innerHeight * .75
      const grosseSchrift = font >= 24
      const nextFlow = grosseSchrift || window.innerWidth < 360 || window.innerHeight < 500 || Boolean(keyboard)
      setFlow(nextFlow)
      setRaster(nextFlow && !grosseSchrift ? (window.innerWidth >= 544 ? 'fuenf' : 'zwei') : null)
      const fest = !nextFlow && window.innerWidth < 1024
      const nav = fest ? bottomRef.current?.getBoundingClientRect().height ?? 0 : 0
      root.style.setProperty('--workspace-bottom-nav-hoehe', `${Math.ceil(nav)}px`)
      root.style.setProperty('--ux-u1a-nav-offset', `${Math.ceil(nav + 12)}px`)
      root.style.scrollPaddingBottom = `${Math.ceil(nav + 16)}px`
    }
    let measureFrame: number | null = null
    const observer = new ResizeObserver(() => {
      // Der Platz für die Leiste verändert auch die Höhe des beobachteten Dokuments.
      if (measureFrame !== null) return
      measureFrame = window.requestAnimationFrame(() => {
        measureFrame = null
        measure()
      })
    })
    observer.observe(root)
    if (bottomRef.current) observer.observe(bottomRef.current)
    window.addEventListener('resize', measure)
    window.visualViewport?.addEventListener('resize', measure)
    measure()
    return () => {
      observer.disconnect()
      if (measureFrame !== null) window.cancelAnimationFrame(measureFrame)
      window.removeEventListener('resize', measure)
      window.visualViewport?.removeEventListener('resize', measure)
      root.style.setProperty('--ux-u1a-nav-offset', before)
      root.style.setProperty('--workspace-bottom-nav-hoehe', beforeNav)
      root.style.scrollPaddingBottom = previousPadding
    }
  }, [shell?.mobile])

  if (!shell) return <TripWorkspaceModeNavigation ansicht={ansicht} kompakt={kompakt} detailOffen={detailOffen} onWechsel={onWechsel} />
  const gewaehlt = (nochmal: boolean) => nochmal ? shell.closeNavigation() : shell.finishNavigation()
  const punkt = ({ schluessel, Icon, label, name = label, aktuell, onClick }: {
    schluessel: string
    Icon: ComponentType<{ 'aria-hidden': 'true' }>
    /** Sichtbarer Text. Der volle Name (`name`) enthält ihn immer. */
    label: string
    name?: string
    aktuell?: 'page' | 'true'
    onClick: (tastatur: boolean) => void
  }, rail: boolean) => (
    <div key={schluessel}>
      <button type="button" className="workspace-nav-link" aria-label={name} aria-current={aktuell} onClick={(e) => onClick(e.detail === 0)}>
        <Icon aria-hidden="true" /><span className={rail ? 'workspace-nav-label' : undefined}>{label}</span>
      </button>
    </div>
  )
  // Mit drei Einträgen gehört die Übersicht zum Bereich «Plan». So zeigt die Leiste immer, wo man ist.
  const imBereich = (view: WorkspaceAnsicht, rail: boolean) => !rail && !breit && Boolean(karte) && view === 'plan' && ansicht === 'uebersicht'
  const weg = (view: WorkspaceAnsicht, rail: boolean, kurz?: string) => punkt({
    schluessel: view, Icon: ICONS[view], label: kurz ?? WORKSPACE_ANSICHT_LABEL[view], name: WORKSPACE_ANSICHT_LABEL[view],
    aktuell: karte?.offen ? undefined : ansicht === view ? 'page' : imBereich(view, rail) ? 'true' : undefined,
    onClick: (tastatur) => { onWechsel(view, tastatur); gewaehlt(ansicht === view && !detailOffen) },
  }, rail)
  const karteWeg = (rail: boolean) => karte ? punkt({
    schluessel: 'karte', Icon: MapIcon, label: 'Karte', aktuell: karte.offen ? 'true' : undefined,
    onClick: () => { karte.onOeffnen(); shell.finishNavigation() },
  }, rail) : null
  const bereich = (ziel: 'budget' | 'notizen', label: string, Icon: typeof MapIcon) => punkt({
    schluessel: ziel, Icon, label, onClick: () => { onBereich(ziel); shell.finishNavigation() },
  }, true)
  const einreise = !flow || raster === 'fuenf' ? 'Einreise' : undefined

  return <>
    {shell.navigation && createPortal(<nav aria-label="Reiseplanung" data-workspace-mode-nav="sidebar">
      {weg('uebersicht', true)}{weg('plan', true)}{karteWeg(true)}{weg('organisieren', true)}
      <Reisetage reise={reise} form="schiene" gewaehlt={tagId} onTag={(id, tastatur) => { onTag(id, tastatur); shell.finishNavigation() }} />
      {bereich('budget', 'Budget', Wallet)}{bereich('notizen', 'Notizen', StickyNote)}{weg('vorbereitung', true)}{weg('einreise', true, 'Einreise')}
    </nav>, shell.navigation)}
    {shell.mobile && createPortal(
      <nav ref={bottomRef} aria-label="Reisebereiche" className="workspace-bottom-nav" data-eintraege={breit ? 5 : 3}
        data-flow={flow} data-flow-raster={raster ?? undefined} data-shell-nav={flow ? 'flow' : 'bottom'} data-workspace-mode-nav="mobile">
        {breit
          ? WORKSPACE_ANSICHTEN.map((view) => weg(view, false, view === 'einreise' ? einreise : undefined))
          : <>{karte ? null : weg('uebersicht', false)}{weg('plan', false, 'Plan')}{karteWeg(false)}{weg('organisieren', false)}</>}
      </nav>, shell.mobile)}
  </>
}
