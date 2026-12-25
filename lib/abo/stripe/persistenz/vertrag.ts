// Isolierter Persistenzvertrag. Der Live-Pfad schreibt nichts und fragt nichts.
// Die dauerhafte Verarbeitung liegt ausschliesslich im unangewendeten SQL-Paket.

import {
  stripeEreignisPersistenzAktiv,
  stripeEreignisPersistenzZustand,
} from './zustand'

export type StripePersistenzAusgang = {
  ok: false
  grund: 'PREPARED_DISABLED'
  zustand: 'PREPARED_DISABLED'
  geschrieben: false
  berechtigt: false
  angefragt: false
}

const GESPERRT: StripePersistenzAusgang = {
  ok: false,
  grund: 'PREPARED_DISABLED',
  zustand: 'PREPARED_DISABLED',
  geschrieben: false,
  berechtigt: false,
  angefragt: false,
}

export function stripeIdentitaetDauerhaftBinden(_eingabe: unknown): StripePersistenzAusgang {
  void _eingabe
  void stripeEreignisPersistenzAktiv()
  void stripeEreignisPersistenzZustand()
  return GESPERRT
}

export function stripeEreignisDauerhaftVerarbeiten(_eingabe: unknown): StripePersistenzAusgang {
  void _eingabe
  void stripeEreignisPersistenzAktiv()
  void stripeEreignisPersistenzZustand()
  return GESPERRT
}

export function stripeEreignisbuchLesen(_eingabe: unknown): StripePersistenzAusgang {
  void _eingabe
  return GESPERRT
}
