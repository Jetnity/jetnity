// lib/trips/tagesfarbe.ts
//
// Acht Tagesfarben für Tagesleiste, Zeitachse und Karte (DESIGN_SYSTEM.md 6.34). Ab Tag 9
// beginnt die Reihe von vorn. Die Farbe ordnet nur zu: Datum oder Tagesnummer steht
// immer daneben, nie die Farbe allein.
//
// Dieselben Werte stehen als `--jet-tag-1` bis `--jet-tag-8` in styles/white-mint.css; der
// Test hält beide gleich. Die Karte ist in Hell und Dunkel hell und braucht deshalb den Hexwert.

import type { CSSProperties } from 'react'

export const TAGESFARBEN = [
  { hell: '#1d715e', dunkel: '#5fc3a5' },
  { hell: '#b4532a', dunkel: '#f2996f' },
  { hell: '#7a6410', dunkel: '#d9bd4e' },
  { hell: '#12372c', dunkel: '#b9c9c0' },
  { hell: '#9a3e5c', dunkel: '#ec94b3' },
  { hell: '#0f766e', dunkel: '#53cbd2' },
  { hell: '#8a4b12', dunkel: '#dda66b' },
  { hell: '#4d7124', dunkel: '#a4cb70' },
] as const

/** 1 bis 8. Eine unlesbare Tagesnummer nimmt die erste Farbe, statt eine zu erfinden. */
export function tagesfarbeNummer(dayIndex: number): number {
  return Number.isInteger(dayIndex) && dayIndex > 0 ? ((dayIndex - 1) % TAGESFARBEN.length) + 1 : 1
}

/** Setzt `--tagesfarbe` auf die Farbkanäle dieses Tages, passend zum Theme. */
export function tagesfarbeStil(dayIndex: number): CSSProperties {
  return { '--tagesfarbe': `var(--jet-tag-${tagesfarbeNummer(dayIndex)})` } as CSSProperties
}

/** Hexwert für die immer helle Karte. Weisse Ziffern darauf sind lesbar. */
export function tagesfarbeKarte(dayIndex: number): string {
  return TAGESFARBEN[tagesfarbeNummer(dayIndex) - 1]!.hell
}
