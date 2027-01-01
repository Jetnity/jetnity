/**
 * Öffnet eine Ansicht der Reise so, wie es Reisende tun (ADR-0286): über die sichtbare Navigation, auf dem Handy für
 * Übersicht, Vorbereitung und Einreise über Tagesleiste und Titelkarte. Findet sich kein Weg, schlägt die Prüfung fehl.
 */
const NAMEN = { uebersicht: 'Übersicht', plan: 'Reiseplan', organisieren: 'Organisieren', vorbereitung: 'Vorbereitung', einreise: 'Einreise & Visum' }

export async function ansichtOeffnen(seite, ansicht) {
  const name = NAMEN[ansicht]
  if (!name) throw new Error(`Unbekannte Ansicht: ${ansicht}`)
  const nav = seite.locator('[data-workspace-mode-nav]:visible')
  await nav.first().waitFor({ timeout: 10_000 })
  const knopf = nav.getByRole('button', { name, exact: true })
  if (await knopf.count()) {
    await knopf.first().click()
  } else {
    if (!(await seite.locator('[data-reise-leiste]').count())) await nav.getByRole('button', { name: 'Reiseplan', exact: true }).first().click()
    if (ansicht === 'uebersicht') {
      await seite.locator('[data-reise-leiste]').getByRole('button', { name, exact: true }).click()
    } else {
      await seite.locator('.reise-titel .reiseoptionen-knopf').click()
      await seite.locator(`[data-reiseoptionen-weg="${ansicht}"]`).click()
    }
  }
  await seite.waitForTimeout(900)
  await seite.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await seite.waitForTimeout(250)
}
