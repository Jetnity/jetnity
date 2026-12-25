import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import ReiseAenderungManuell from '@/components/trips/ReiseAenderungManuell'
import TripWorkspaceEditSurface from '@/components/trips/TripWorkspaceEditSurface'
import Hotelsuche from '@/components/trips/organisieren/Hotelsuche'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { offenInReise } from '@/lib/trips/organisieren/offen'
import { kontrast, paareSammeln } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'

type Modus = 'direkt' | 'simulation' | 'zeitraum'
const reise = aufenthaltFixture()
const root = createRoot(document.getElementById('root')!)
const noop = () => {}
const buttons = (el: ParentNode) => Array.from(el.querySelectorAll('button'))
const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))

async function messen(modus: Modus, theme: 'light' | 'dark', schrift: number) {
  document.documentElement.dataset.workspaceTheme = theme
  document.documentElement.style.fontSize = schrift + '%'
  // Remount for each case so the previous calendar, focus and modal state cannot leak.
  flushSync(() => root.render(null))
  flushSync(() => root.render(<div className="workspace-shell" data-workspace-theme={theme}><main className="workspace-content">
    {modus === 'zeitraum'
      ? <section className="org-workspace"><Hotelsuche reise={reise} offen={offenInReise(reise, reise.ohneTag)} /></section>
      : <TripWorkspaceEditSurface reise={reise} quelle="guest" ansicht="uebersicht" onClose={noop}>
        <ReiseAenderungManuell reise={reise} quelle="guest" simulation={modus === 'simulation'} onSperre={noop} onGespeichert={noop} onNeu={noop} />
      </TripWorkspaceEditSurface>}
  </main></div>))
  if (modus !== 'zeitraum') {
    const gruppe = document.querySelector<HTMLButtonElement>('[aria-controls="edit-group-zeitraum"]')!
    flushSync(() => gruppe.click())
  }
  const trigger = document.querySelector<HTMLButtonElement>(modus === 'zeitraum' ? 'button[name=anreise]' : '#edit-group-zeitraum .reise-datum-trigger')!
  await frame()
  await Promise.all(trigger.getAnimations({ subtree: true }).map(a => a.finished))
  const rect = trigger.getBoundingClientRect()
  const texte = paareSammeln(trigger).filter(p => p.kind === 'text').map(p => ({
    text: p.name, fg: p.color, bg: p.background, kontrast: p.background && !p.unsupported ? kontrast(p.color, p.background) : 0,
  }))
  const fehler: string[] = []
  if (modus !== 'zeitraum') {
    const erwartet = [trigger.querySelector('span')!.textContent, trigger.querySelector('strong')!.textContent]
    if (erwartet.some(text => !texte.some(p => p.text === text && p.kontrast >= 4.5))) fehler.push('F1')
    if (rect.width < 44 || rect.height < 44 || trigger.scrollHeight > trigger.clientHeight) fehler.push('F3')
  }
  flushSync(() => trigger.click())
  await frame()
  const kalender = document.querySelector<HTMLDialogElement>('dialog.reise-kalender[open]')!
  const popup = kalender.getBoundingClientRect()
  const monate = Array.from(kalender.querySelectorAll('table')).filter(t => t.getBoundingClientRect().width > 0)
  const tage = monate.flatMap(table => buttons(table).map(tag => tag.getBoundingClientRect()))
  const minBreite = Math.min(...tage.map(d => d.width)), minHoehe = Math.min(...tage.map(d => d.height))
  const ueberlappung = tage.some((a, i) => tage.slice(i + 1).some(b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom))
  const siebenSpalten = monate.every(m => m.querySelectorAll('th').length === 7 && Array.from(m.rows).every(r => r.cells.length === 7))
  const ueberlauf = document.documentElement.scrollWidth - innerWidth
  const innenUeberlauf = kalender.scrollWidth - kalender.clientWidth
  const abgeschnitten = popup.left < 0 || popup.right > innerWidth || tage.some(d => d.left < popup.left || d.right > popup.right)
  const erwartetMonate = innerWidth >= 726 ? 2 : 1
  if (!tage.length || !siebenSpalten || minBreite < 44 || minHoehe < 44 || ueberlappung ||
      ueberlauf > 0 || innenUeberlauf > 0 || abgeschnitten || monate.length !== erwartetMonate) fehler.push('F2')
  return { modus, theme, schrift, breite: innerWidth, wurzelschrift: getComputedStyle(document.documentElement).fontSize,
    trigger: { breite: rect.width, hoehe: rect.height, texte }, monate: monate.length, tage: tage.length,
    minBreite, minHoehe, siebenSpalten, ueberlappung, abgeschnitten, ueberlauf, innenUeberlauf, fehler }
}

export type KalenderMessung = Awaited<ReturnType<typeof messen>>
declare global { interface Window { kalenderMessen: typeof messen } }
window.kalenderMessen = messen
