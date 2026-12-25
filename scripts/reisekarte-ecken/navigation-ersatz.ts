/** Nur die lokale Abnahme. Kein Router, kein Seitenwechsel. */
export function useRouter() {
  return { refresh() {}, push() {}, replace() {} }
}
