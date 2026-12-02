// Einfache Plausibilitätsprüfung zwischen einem Unsplash-Foto und dem Ort, den Jetnity belegt hat.
//
// Die Suche nach einem Namen ist unscharf («Georgia», «Paris», «Lagos», «Bali» als Marke). Ein Foto
// wird deshalb nur gezeigt, wenn seine eigenen Angaben (Titel, Beschreibung, Schlagwörter, Ort) den
// belegten Ort nennen und kein anderes Land behaupten. Alles andere ist «nicht plausibel», und
// Jetnity zeigt dann kein Foto (neutrales Motiv, vorhandenes Bild oder gekennzeichnete Illustration).
//
// Bewusst klein und ohne Daten: keine Wörterbücher, keine Übersetzung, keine Bilderkennung.
// Die Länderliste kommt aus `Intl.DisplayNames`.

export type Ortsbezug = {
  /** Namen, unter denen der Ort in Fotoangaben vorkommen darf: kanonischer Name, Quellname, Alias. */
  namen: readonly string[]
  /** ISO-3166-1 alpha-2, bereits vom Server belegt. */
  land: string
}

export type FotoAngaben = {
  /** Titel, Beschreibung, Schlagwörter, Ortsangabe des Fotos; unbekannte Felder dürfen fehlen. */
  felder: readonly (string | null | undefined)[]
  /** Land aus der Ortsangabe des Fotos, falls der Anbieter eines liefert. */
  land?: string | null
}

export type Plausibilitaet =
  | { plausibel: true }
  | { plausibel: false; grund: 'ort-nicht-genannt' | 'anderes-land' | 'name-zu-kurz' }

const MIN_NAME = 3

const ERSATZ: Readonly<Record<string, string>> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ł: 'l', ı: 'i', þ: 'th', ð: 'd' }

/** Kleinbuchstaben ohne Akzente, Satzzeichen als Leerzeichen, genau ein Leerzeichen zwischen Wörtern. */
export function normalisieren(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('en')
    .replace(/[ßæœøđłıþð]/g, (zeichen) => ERSATZ[zeichen] ?? zeichen)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** Ganzes Wort oder ganze Wortfolge, nie ein Teilstück («Rom» steckt nicht in «Romantik»). */
export function nenntName(normalisierterText: string, normalisierterName: string): boolean {
  if (!normalisierterName) return false
  return ` ${normalisierterText} `.includes(` ${normalisierterName} `)
}

const LAND_ALIASE: Readonly<Record<string, string>> = {
  usa: 'US',
  'u s a': 'US',
  uk: 'GB',
  england: 'GB',
  scotland: 'GB',
  wales: 'GB',
  'northern ireland': 'GB',
  holland: 'NL',
  uae: 'AE',
}

let laender: ReadonlyMap<string, string> | null = null

/** Normalisierter Ländername → ISO-Code, auf Englisch und Deutsch, einmal aufgebaut. */
function laenderNamen(): ReadonlyMap<string, string> {
  if (laender) return laender
  const karte = new Map<string, string>()
  for (const sprache of ['en', 'de']) {
    let anzeige: Intl.DisplayNames
    try {
      anzeige = new Intl.DisplayNames([sprache], { type: 'region' })
    } catch {
      continue
    }
    for (let a = 65; a <= 90; a += 1) {
      for (let b = 65; b <= 90; b += 1) {
        const code = String.fromCharCode(a, b)
        let name: string | undefined
        try {
          name = anzeige.of(code)
        } catch {
          continue
        }
        if (!name || name.toUpperCase() === code) continue
        const schluessel = normalisieren(name)
        if (schluessel.length >= MIN_NAME && !karte.has(schluessel)) karte.set(schluessel, code)
      }
    }
  }
  for (const [alias, code] of Object.entries(LAND_ALIASE)) karte.set(alias, code)
  laender = karte
  return karte
}

function laenderGenannt(normalisierterText: string): Set<string> {
  const treffer = new Set<string>()
  for (const [name, code] of laenderNamen()) {
    if (nenntName(normalisierterText, name)) treffer.add(code)
  }
  return treffer
}

function ohneOrtsnamen(text: string, namen: readonly string[]): string {
  let rest = ` ${text} `
  for (const name of namen) rest = rest.split(` ${name} `).join('  ')
  return rest.trim()
}

/**
 * Urteil über ein Foto. Plausibel ist es nur, wenn
 *   1. mindestens ein Name des belegten Ortes in den Angaben des Fotos als ganzes Wort steht und
 *   2. weder die Ortsangabe des Fotos noch sein Text ein anderes Land nennen.
 * Ein Ortsname, der zugleich ein Ländername ist («Singapur», «Panama»), zählt für den eigenen Ort
 * und nie als Widerspruch.
 */
export function ortPlausibel(bezug: Ortsbezug, foto: FotoAngaben): Plausibilitaet {
  const namen = [...new Set(bezug.namen.map(normalisieren).filter((name) => name.length >= MIN_NAME))]
  if (namen.length === 0) return { plausibel: false, grund: 'name-zu-kurz' }

  const text = normalisieren(foto.felder.filter((feld): feld is string => typeof feld === 'string').join(' | '))
  if (!namen.some((name) => nenntName(text, name))) return { plausibel: false, grund: 'ort-nicht-genannt' }

  const erwartet = bezug.land.trim().toUpperCase()
  const genannt = laenderGenannt(ohneOrtsnamen(text, namen))
  genannt.delete(erwartet)
  if (genannt.size > 0) return { plausibel: false, grund: 'anderes-land' }

  const fotoLand = typeof foto.land === 'string' ? normalisieren(foto.land) : ''
  if (fotoLand) {
    const code = fotoLand.length === 2 ? fotoLand.toUpperCase() : (laenderNamen().get(fotoLand) ?? null)
    if (code && code !== erwartet) return { plausibel: false, grund: 'anderes-land' }
  }
  return { plausibel: true }
}
