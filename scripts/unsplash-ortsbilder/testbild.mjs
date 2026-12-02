// scripts/unsplash-ortsbilder/testbild.mjs
//
// Erkennbar künstliche Querformat-Bilder (Aufschrift «TESTBILD») als Ersatz für die Datei hinter `images.unsplash.com`.
// Sie zeigen keinen echten Ort, damit ein Foto in den Abnahmebildern nie als «falsches Foto» zu einem Ort gelesen wird.
// Es gibt keine mitgelieferten Reisefotos mehr (Unsplash ist die einzige Bildquelle); die Kontrastmessung läuft deshalb
// auf diesen Testbildern, die die schwierigen Fälle für Text auf Bild abdecken:
//
//   himmel           Hügel vor hellem Himmel (Standard der Abnahme)
//   schnee           fast weisse Fläche mit zarten Schatten
//   weiss            reines Weiss (strengster Fall für weissen Text)
//   struktur         feine, kontrastreiche Streifen (der schlechteste Pixel je Textzeile entscheidet)
//   dunkel           fast Schwarz
//   sonnenuntergang  Orange bis Magenta mit hellem Sonnenkern
//   gruen            mittleres Blattgrün mit feiner Körnung
//
// Sie werden im Browser gezeichnet und nicht in das Repository geschrieben.

export const TESTBILDNAMEN = ['himmel', 'schnee', 'weiss', 'struktur', 'dunkel', 'sonnenuntergang', 'gruen']

async function zeichnen(browser, name) {
  const kontext = await browser.newContext()
  const seite = await kontext.newPage()
  const daten = await seite.evaluate((welches) => {
    const B = 2400
    const H = 1600
    const leinwand = document.createElement('canvas')
    leinwand.width = B
    leinwand.height = H
    const z = leinwand.getContext('2d')
    let zufall = 7
    const rauschen = () => {
      zufall = (zufall * 16807) % 2147483647
      return zufall / 2147483647
    }
    const verlauf = (farben, bis = H) => {
      const g = z.createLinearGradient(0, 0, 0, bis)
      farben.forEach(([stelle, farbe]) => g.addColorStop(stelle, farbe))
      z.fillStyle = g
      z.fillRect(0, 0, B, H)
    }
    if (welches === 'himmel') {
      verlauf([[0, '#8fb8d8'], [1, '#f6e2b0']], 1000)
      z.fillStyle = '#fff4cf'
      z.beginPath()
      z.arc(1750, 520, 120, 0, Math.PI * 2)
      z.fill()
      ;[
        ['#8fa98a', 820, 260, 0.0018],
        ['#6e8f6a', 960, 220, 0.0026],
        ['#4f7358', 1120, 180, 0.0034],
        ['#34513f', 1300, 140, 0.0046],
      ].forEach(([farbe, basis, hoehe, frequenz], index) => {
        z.fillStyle = farbe
        z.beginPath()
        z.moveTo(0, H)
        for (let x = 0; x <= B; x += 8) z.lineTo(x, basis - hoehe * Math.sin(x * frequenz + index * 1.7) * 0.6 - hoehe * 0.4)
        z.lineTo(B, H)
        z.closePath()
        z.fill()
      })
    } else if (welches === 'schnee') {
      verlauf([[0, '#f7f9fb'], [1, '#e6ebf0']])
      for (let i = 0; i < 40; i += 1) {
        z.fillStyle = `rgba(190,205,220,${0.08 + rauschen() * 0.1})`
        z.beginPath()
        z.ellipse(rauschen() * B, rauschen() * H, 180 + rauschen() * 420, 40 + rauschen() * 120, rauschen() * Math.PI, 0, Math.PI * 2)
        z.fill()
      }
    } else if (welches === 'weiss') {
      z.fillStyle = '#ffffff'
      z.fillRect(0, 0, B, H)
    } else if (welches === 'struktur') {
      z.fillStyle = '#ffffff'
      z.fillRect(0, 0, B, H)
      z.fillStyle = '#000000'
      for (let x = 0; x < B; x += 6) z.fillRect(x, 0, 3, H)
      for (let y = 0; y < H; y += 24) z.fillRect(0, y, B, 2)
    } else if (welches === 'dunkel') {
      verlauf([[0, '#0b0e12'], [1, '#161b21']])
    } else if (welches === 'sonnenuntergang') {
      verlauf([[0, '#3b2a63'], [0.45, '#d4577a'], [0.75, '#f2994a'], [1, '#ffd37a']], 1100)
      const sonne = z.createRadialGradient(1700, 860, 10, 1700, 860, 420)
      sonne.addColorStop(0, '#fffbe6')
      sonne.addColorStop(0.3, 'rgba(255,238,170,0.95)')
      sonne.addColorStop(1, 'rgba(255,200,120,0)')
      z.fillStyle = sonne
      z.fillRect(0, 0, B, H)
      z.fillStyle = '#2a1a33'
      z.beginPath()
      z.moveTo(0, H)
      for (let x = 0; x <= B; x += 8) z.lineTo(x, 1150 - 120 * Math.sin(x * 0.003) * 0.7 - 60)
      z.lineTo(B, H)
      z.closePath()
      z.fill()
    } else {
      z.fillStyle = '#4b7d4a'
      z.fillRect(0, 0, B, H)
      for (let i = 0; i < 9000; i += 1) {
        const g = 80 + Math.floor(rauschen() * 110)
        z.fillStyle = `rgba(${Math.floor(g * 0.5)},${g},${Math.floor(g * 0.45)},0.55)`
        z.beginPath()
        z.ellipse(rauschen() * B, rauschen() * H, 8 + rauschen() * 26, 3 + rauschen() * 10, rauschen() * Math.PI, 0, Math.PI * 2)
        z.fill()
      }
    }
    z.fillStyle = 'rgba(128,128,128,0.8)'
    z.font = '700 64px sans-serif'
    z.fillText('TESTBILD', 80, 1480)
    return leinwand.toDataURL('image/jpeg', 0.85).split(',')[1]
  }, name)
  await kontext.close()
  return Buffer.from(daten, 'base64')
}

/** Das Standard-Testbild der Abnahme (Hügel vor hellem Himmel). */
export function testbild(browser) {
  return zeichnen(browser, 'himmel')
}

/** Alle Testbilder, nach Name. */
export async function testbilder(browser) {
  const bilder = {}
  for (const name of TESTBILDNAMEN) bilder[name] = await zeichnen(browser, name)
  return bilder
}
