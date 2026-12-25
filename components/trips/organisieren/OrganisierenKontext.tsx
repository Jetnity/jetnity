'use client'

import { createContext, useContext } from 'react'

import type { EintragVorgabe } from '@/lib/trips/reiseschritte'

/** Öffnet den Reiseplan mit einem vorbereiteten Eintrag. Fehlt ausserhalb des Reise-Workspace, dann gibt es den Weg nicht. */
export const EintragenKontext = createContext<((vorgabe: EintragVorgabe) => void) | null>(null)
export const useEintragen = () => useContext(EintragenKontext)
