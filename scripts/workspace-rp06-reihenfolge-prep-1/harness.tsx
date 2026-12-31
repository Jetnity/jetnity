import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { beispiel, testzugriff } from './beispiel'
import { Tagesreihenfolge } from './Tagesreihenfolge'

function Probe({ fall }: { fall: string }) {
  const [reise, setReise] = useState(() => {
    const start = beispiel()
    if (fall === 'lang') start.days[2]!.items[1]!.title = 'Hafenpromenade'.repeat(8)
    return start
  })
  const [port] = useState(() => testzugriff(reise, fall))
  const [writes, setWrites] = useState(0)
  const zugriff = {
    ...port.zugriff,
    schreiben: async (...args: Parameters<typeof port.zugriff.schreiben>) => {
      try { return await port.zugriff.schreiben(...args) }
      finally { setWrites(port.anzahl()) }
    },
  }
  return (
    <main className="workspace-content p-2">
      <Tagesreihenfolge reise={reise} tagId="day-3" zugriff={zugriff} onBestaetigt={setReise} />
      <div hidden id="protokoll">{JSON.stringify({ writes, revision: reise.revision,
        ids: reise.days[2]!.items.map(p => p.id) })}</div>
      {fall === 'wechsel' && <button type="button" onClick={() => setReise({ ...reise, revision: reise.revision + 1 })}>Externe Änderung</button>}
    </main>
  )
}

export function pruefen(root: HTMLElement) {
  Object.defineProperty(window, 'PrivacyBee', { value: {
    hasExplicitConsent: () => true,
    getConsent: (art: string) => ['SECURITY_STORAGE', 'FUNCTIONALITY_STORAGE'].includes(art),
  } })
  createRoot(root).render(<Probe fall={root.dataset.fall ?? ''} />)
}

if (typeof document !== 'undefined') {
  const root = document.getElementById('root')
  if (root) pruefen(root)
}
