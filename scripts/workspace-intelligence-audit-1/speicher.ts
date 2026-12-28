/** Gestellter localStorage für den Offline-Gastspeicher. Kein Browser, kein Netz. */
export function speicherStellen() {
  const ablage = new Map<string, string>()
  const localStorage = {
    getItem: (schluessel: string) => ablage.get(schluessel) ?? null,
    setItem: (schluessel: string, wert: string) => {
      ablage.set(schluessel, wert)
    },
    removeItem: (schluessel: string) => {
      ablage.delete(schluessel)
    },
  }
  Object.assign(globalThis, { window: { localStorage } })
  return {
    ablage,
    setzen: (schluessel: string, wert: unknown) => {
      ablage.set(schluessel, typeof wert === 'string' ? wert : JSON.stringify(wert))
    },
    leeren: () => ablage.clear(),
  }
}
