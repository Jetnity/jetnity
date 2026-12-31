import assert from 'node:assert/strict'
import type { Locator } from 'playwright'

/** Auch bei 200 % Schrift müssen beide Enden und die Mitte jedes Ziels erreichbar sein. */
export async function leistenPruefen(root: Locator) {
  const fehler = await root.locator('.trip-chips, .trip-segments, [role="group"][aria-label="Strecken deiner Reise"], [data-flugstrecken]').evaluateAll(rows => {
    const probleme: string[] = []
    for (const row of rows) {
      if (!row.clientWidth || row.closest('[inert], [hidden]')) continue
      // scrollLeft funktioniert auch bei overflow: hidden, horizontale Bedienung hingegen nicht.
      if (row.scrollWidth > row.clientWidth && !['auto', 'scroll'].includes(getComputedStyle(row).overflowX)) {
        probleme.push((row.getAttribute('aria-label') ?? row.className) + ' nicht horizontal scrollbar')
      }
      const vorher = row.scrollLeft
      const links = row.getBoundingClientRect().left + row.clientLeft
      const rechts = links + row.clientWidth
      for (const el of row.querySelectorAll<HTMLElement>(':scope > button')) {
        if (!el.offsetWidth) continue
        for (const anteil of [0, .5, 1]) {
          const punkt = () => {
            const r = el.getBoundingClientRect()
            return r.left + r.width * anteil
          }
          row.scrollLeft += punkt() - (links + rechts) / 2
          const x = punkt()
          if (x < Math.max(0, links) - 1 || x > Math.min(innerWidth, rechts) + 1) {
            probleme.push((el.innerText || el.ariaLabel) + ' bei ' + anteil + ' nicht erreichbar')
          }
        }
      }
      row.scrollLeft = vorher
    }
    return probleme
  })
  assert.deepEqual(fehler, [])
}
