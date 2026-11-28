// scripts/unsplash-ortsbilder/testbild.mjs
//
// Ein erkennbar künstliches Querformat-Bild (Hügel vor hellem Himmel, Aufschrift «TESTBILD») als Ersatz für die
// Datei hinter `images.unsplash.com`. Es zeigt keinen echten Ort, damit ein Foto in den Abnahmebildern nie als
// «falsches Foto» zu einem Ort gelesen wird. Der helle Himmel ist absichtlich der schwierige Fall für Text auf Bild.
// Es wird im Browser gezeichnet und nicht in das Repository geschrieben.

export async function testbild(browser) {
  const kontext = await browser.newContext()
  const seite = await kontext.newPage()
  const daten = await seite.evaluate(() => {
    const leinwand = document.createElement('canvas')
    leinwand.width = 2400
    leinwand.height = 1600
    const z = leinwand.getContext('2d')
    const himmel = z.createLinearGradient(0, 0, 0, 1000)
    himmel.addColorStop(0, '#8fb8d8')
    himmel.addColorStop(1, '#f6e2b0')
    z.fillStyle = himmel
    z.fillRect(0, 0, 2400, 1600)
    z.fillStyle = '#fff4cf'
    z.beginPath()
    z.arc(1750, 520, 120, 0, Math.PI * 2)
    z.fill()
    const huegel = [
      ['#8fa98a', 820, 260, 0.0018],
      ['#6e8f6a', 960, 220, 0.0026],
      ['#4f7358', 1120, 180, 0.0034],
      ['#34513f', 1300, 140, 0.0046],
    ]
    huegel.forEach(([farbe, basis, hoehe, frequenz], index) => {
      z.fillStyle = farbe
      z.beginPath()
      z.moveTo(0, 1600)
      for (let x = 0; x <= 2400; x += 8) z.lineTo(x, basis - hoehe * Math.sin(x * frequenz + index * 1.7) * 0.6 - hoehe * 0.4)
      z.lineTo(2400, 1600)
      z.closePath()
      z.fill()
    })
    z.fillStyle = 'rgba(255,255,255,0.8)'
    z.font = '700 64px sans-serif'
    z.fillText('TESTBILD', 80, 1480)
    return leinwand.toDataURL('image/jpeg', 0.85).split(',')[1]
  })
  await kontext.close()
  return Buffer.from(daten, 'base64')
}
