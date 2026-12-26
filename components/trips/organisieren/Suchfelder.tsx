'use client'

import { type ReactNode } from 'react'
import { Loader2, Search } from 'lucide-react'

export function Feld({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="org-field">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function SucheKnopf({ busy = false }: { busy?: boolean }) {
  return (
    <button className="org-go" type="submit" disabled={busy}>
      {busy ? <Loader2 className="animate-spin" /> : <Search />} {busy ? 'Sucht …' : 'Suchen'}
    </button>
  )
}
