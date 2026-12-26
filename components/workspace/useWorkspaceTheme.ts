'use client'

import { useState, useSyncExternalStore } from 'react'

import { WORKSPACE_THEME_KEY } from '@/lib/ui/workspace-theme-boot'

// Browser-local display only: no account setting, auth, database or travel data.
const STORAGE_KEY = WORKSPACE_THEME_KEY
const CHANGED = 'jetnity:workspace-theme-change'
export type WorkspaceTheme = 'light' | 'dark'
const serverTheme = (): WorkspaceTheme => 'light'

/** Farbe der Browserleiste auf dem Telefon: dieselbe wie der Seitengrund (styles/white-mint.css). */
const BROWSERLEISTE: Record<WorkspaceTheme, string> = { light: '#f7f8f6', dark: '#111514' }

function dokumentThema(next: WorkspaceTheme) {
  if (typeof document === 'undefined') return
  document.querySelector?.('meta[name="theme-color"]')?.setAttribute('content', BROWSERLEISTE[next])
  if (next === 'dark') document.documentElement.setAttribute('data-workspace-theme', 'dark')
  else document.documentElement.removeAttribute('data-workspace-theme')
}

// An old "green" display was dark. Migrate it to the new neutral dark mode
// without touching a trip, user account or Supabase setting.
function createThemeStore() {
  let theme: WorkspaceTheme = 'light'
  const listeners = new Set<() => void>()
  const update = (next: WorkspaceTheme) => {
    dokumentThema(next)
    if (theme === next) return
    theme = next
    listeners.forEach(listener => listener())
  }
  const read = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      const next: WorkspaceTheme = raw === 'dark' || raw === 'green' ? 'dark' : 'light'
      if (raw === 'green') {
        try { localStorage.setItem(STORAGE_KEY, 'dark') } catch { /* read remains usable */ }
      }
      update(next)
    } catch { /* A blocked preference store leaves the existing visible theme usable. */ }
  }
  const setTheme = (next: WorkspaceTheme) => {
    try { localStorage.setItem(STORAGE_KEY, next) }
    catch { /* Preference storage is optional. */ }
    update(next)
    window.dispatchEvent(new CustomEvent(CHANGED, { detail: next }))
  }
  return {
    getSnapshot: () => theme,
    subscribe(listener: () => void) {
      listeners.add(listener)
      read()
      const storageChanged = (event: StorageEvent) => {
        if (event.key === STORAGE_KEY || event.key === null) read()
      }
      const sameTabChanged = (event: Event) => {
        const next = (event as CustomEvent<WorkspaceTheme>).detail
        if (next === 'light' || next === 'dark') update(next)
        else read()
      }
      window.addEventListener('storage', storageChanged)
      window.addEventListener(CHANGED, sameTabChanged)
      return () => {
        listeners.delete(listener)
        window.removeEventListener('storage', storageChanged)
        window.removeEventListener(CHANGED, sameTabChanged)
      }
    },
    setTheme,
    toggle() { setTheme(theme === 'dark' ? 'light' : 'dark') },
  }
}

/**
 * `toggleTheme` hat seit dem Premium-Redesign (PR A) keinen Aufrufer im Arbeitsbereich mehr: die Oberfläche wählt
 * Hell und Dunkel über «Darstellung» (`setTheme`). Bewusst behalten. Der gleichnamige Admin-Schalter
 * (`app/(admin)/admin/layout.tsx`) ist ein anderer, eigener Pfad und bleibt unberührt.
 */
export default function useWorkspaceTheme() {
  const [store] = useState(createThemeStore)
  const theme = useSyncExternalStore(store.subscribe, store.getSnapshot, serverTheme)
  return { theme, toggleTheme: store.toggle, setTheme: store.setTheme }
}
