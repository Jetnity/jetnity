export type Pruefstatus = 'PASS' | 'FAIL' | 'BLOCKED'

export type Tw9GruppeId =
  | 'TW9-01'
  | 'TW9-02'
  | 'TW9-03'
  | 'TW9-04'
  | 'TW9-05'
  | 'TW9-06'
  | 'TW9-07'
  | 'TW9-08'
  | 'TW9-09'
  | 'TW9-10'
  | 'TW9-11'
  | 'TW9-12'

export type SzenarioErgebnis = {
  id: string
  gruppe: Tw9GruppeId | 'TW8' | 'PAKETE' | 'GRENZEN'
  titel: string
  umfang: 'intelligence' | 'ausserhalb'
  status: Pruefstatus
  erwartung: string
  beobachtung: string
  funktionen: string[]
  datei?: string
  zeile?: number
  reproduktion?: string
}

export type GruppenErgebnis = {
  id: Tw9GruppeId
  name: string
  status: Pruefstatus
  intelligence: Pruefstatus
  szenarien: string[]
  hinweis: string
}

export type Produktbefund = {
  id: string
  gruppe: Tw9GruppeId | 'TW8' | 'PAKETE' | 'GRENZEN'
  szenario: string
  schwere: 'hoch' | 'mittel' | 'niedrig'
  titel: string
  erwartung: string
  beobachtung: string
  datei: string
  zeile: number
  reproduktion: string
}

export type Laufbericht = {
  auftrag: 'TW9-I1'
  basisSha: string
  headSha: string
  treeSha: string
  gestartetAm: string
  beendetAm: string
  netzaufrufe: number
  wiederholbar: boolean
  gruppen: GruppenErgebnis[]
  szenarien: SzenarioErgebnis[]
  befunde: Produktbefund[]
  pakete: { id: string; status: 'PREPARED_DISABLED' | 'FAIL'; nachweis: string }[]
  tw8: 'BLOCKED'
  gesamtlauf: Pruefstatus
  zusammenfassung: {
    pass: number
    fail: number
    blocked: number
    intelligencePass: number
    intelligenceFail: number
    intelligenceBlocked: number
  }
}
