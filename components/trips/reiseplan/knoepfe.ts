// Gemeinsame Klassen für Knöpfe und Felder im Reiseplan. Pro Ansicht ein gefüllter
// Hauptknopf, der Rest mit Kontur oder als Text.

const GRUND = 'inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-full px-5 py-2 text-center text-sm font-semibold disabled:pointer-events-none disabled:opacity-50'

export const HAUPTKNOPF = `${GRUND} bg-primary text-primary-foreground hover:bg-primary/90`
export const NEBENKNOPF = `${GRUND} border border-input bg-card text-foreground hover:bg-muted`
export const LOESCHKNOPF = `${GRUND} border border-input bg-card text-destructive hover:bg-muted`
export const GEFAHRKNOPF = `${GRUND} bg-destructive text-destructive-foreground hover:bg-destructive/90`
export const TEXTKNOPF = 'inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full px-1 py-2 text-left text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground disabled:pointer-events-none disabled:opacity-50'
/** Der eine Weg zurück, immer oben links. */
export const RUECKWEG = '-ml-1 mb-2 inline-flex min-h-11 max-w-full items-center gap-2 rounded-full px-1 py-2 text-left text-sm font-semibold text-foreground hover:underline underline-offset-4'

/** Zwei Felder nebeneinander, solange beide lesbar bleiben. */
export const FELDPAAR = 'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-4'

/** Formularfelder: Beschriftung über dem Feld, 16 px Schrift gegen das Zoomen auf dem iPhone. */
export const FELD = 'grid min-w-0 content-start gap-1.5 text-sm font-semibold text-foreground'
export const EINGABE = 'min-h-12 w-full min-w-0 max-w-full rounded-control border border-input bg-card px-3.5 text-base font-normal text-foreground placeholder:text-muted-foreground disabled:opacity-60'
export const AUSWAHL = `${EINGABE} plan-auswahl`
