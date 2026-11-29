import { createHash } from 'node:crypto'

// Keep this normalization and the section rules in lockstep with
// official_v3_at_private.normalize_official_html_v3 and passage_rules_v3.
// A disposable PostgreSQL test compares the two on the same fixtures.

const BLOCKS = ['script', 'style', 'noscript', 'nav', 'header', 'footer']

export function normalizeOfficialHtml(html) {
  let s = html ?? ''
  for (const tag of BLOCKS) {
    const pattern = new RegExp(`<${tag}[^>]*>[\\s\\S]*?</${tag}>`, 'gi')
    s = s.replace(pattern, ' ')
  }
  const named = [
    ['&nbsp;', ' '], ['&#160;', ' '], ['&#x00a0;', ' '], ['&#xa0;', ' '],
    ['&#167;', '§'], ['&#x00a7;', '§'], ['&#xa7;', '§'],
    ['&uuml;', 'ü'], ['&ouml;', 'ö'], ['&auml;', 'ä'],
    ['&Uuml;', 'Ü'], ['&Ouml;', 'Ö'], ['&Auml;', 'Ä'],
    ['&ndash;', '–'], ['&mdash;', '—'], ['&#8211;', '–'], ['&#8212;', '—'],
    ['&quot;', '"'], ['&lt;', '<'], ['&gt;', '>'],
  ]
  for (const [from, to] of named) s = s.split(from).join(to)
  s = s.replace(/&#x([0-9a-fA-F]{1,6});|&#([0-9]{1,7});/g, (_all, hex, dec) => decodeCodePoint(hex ? Number.parseInt(hex, 16) : Number.parseInt(dec, 10)))
  s = s.split('&amp;').join('&')
  s = s.replace(/<[^>]+>/g, ' ')
  s = [...s].map(ch => {
    const cp = ch.codePointAt(0)
    if (cp === 0xa0 || (cp >= 0x2000 && cp <= 0x200b) || cp === 0x202f || cp === 0xfeff) return ' '
    return ch
  }).join('')
  s = s.replace(/[ \t\r\n\f]+/g, ' ').trim()
  s = s.replace(/§ *(\d+)/g, '§ $1')
  return s.replace(/[ \t\r\n\f]+/g, ' ').trim()
}

function decodeCodePoint(cp) {
  if (!Number.isFinite(cp) || cp < 0 || cp > 0x10ffff) return ' '
  if (cp === 0xa0 || (cp >= 0x2000 && cp <= 0x200b) || cp === 0x202f || cp === 0xfeff) return ' '
  if (cp === 0xa7) return '§'
  if (cp === 0x2013) return '–'
  if (cp === 0x2014) return '—'
  if (cp < 32) return ' '
  return String.fromCodePoint(cp)
}

export function splitSentences(text) {
  const out = []
  let start = 0
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if ((ch === '.' || ch === '!' || ch === '?') && text[i + 1] === ' ') {
      out.push(text.slice(start, i + 1).trim())
      start = i + 2
    }
  }
  if (start < text.length && text.slice(start).trim()) out.push(text.slice(start).trim())
  return out.filter(Boolean)
}

function findHeading(text, label) {
  const hits = []
  let from = 0
  while (from <= text.length) {
    const at = text.indexOf(label, from)
    if (at < 0) break
    const before = at === 0 ? ' ' : text[at - 1]
    const after = text[at + label.length] ?? ' '
    if ((before === ' ' || before === '\n') && !/[0-9A-Za-zÄÖÜäöü]/.test(after)) hits.push(at)
    from = at + label.length
  }
  return hits
}

function hasToken(sentence, token) {
  let from = 0
  while (from <= sentence.length) {
    const at = sentence.indexOf(token, from)
    if (at < 0) return false
    const after = sentence[at + token.length] ?? ' '
    if (!/[0-9A-Za-zÄÖÜäöü]/.test(after)) return true
    from = at + token.length
  }
  return false
}

function paragraphChunks(text, number) {
  const label = `§ ${number}`
  return findHeading(text, label).map(at => {
    const rest = text.slice(at + label.length)
    const next = rest.search(/§ \d/)
    return `${label}${next < 0 ? rest : rest.slice(0, next)}`.trim()
  })
}

function sentenceWith(chunks, tokens) {
  for (const chunk of chunks) {
    for (const sentence of splitSentences(chunk)) {
      if (tokens.every(token => hasToken(sentence, token))) return sentence
    }
  }
  return null
}

function consecutivePair(text, tokens) {
  const list = splitSentences(text)
  for (let i = 0; i < list.length; i += 1) {
    const pair = i + 1 < list.length ? `${list[i]} ${list[i + 1]}` : list[i]
    if (tokens.every(token => hasToken(pair, token))) return pair
  }
  return null
}

function sliceUntil(text, startLabel, endMarker) {
  return findHeading(text, startLabel).map(at => {
    const rest = text.slice(at)
    const follow = rest.slice(startLabel.length)
    const cut = follow.indexOf(endMarker)
    return rest.slice(0, cut < 0 ? rest.length : startLabel.length + cut).trim()
  })
}

function ordered(text, tokens) {
  let from = 0
  for (const token of tokens) {
    const at = text.indexOf(token, from)
    if (at < 0) return false
    from = at + token.length
  }
  return true
}

function result(rules, passages) {
  const gap = rules.find(rule => rule.status === 'FAIL')?.id ?? null
  const passage = gap ? null : passages.filter(Boolean).join(' · ')
  return {
    gap,
    passage,
    passageSha256: passage ? createHash('sha256').update(passage, 'utf8').digest('hex') : null,
    rules,
  }
}

function rule(id, passage) {
  return { id, status: passage ? 'PASS' : 'FAIL' }
}

export function evaluateEvidence(evidenceId, html) {
  const text = normalizeOfficialHtml(html)
  if (evidenceId === 'K5-01') {
    const s2 = sentenceWith(paragraphChunks(text, 2), ['Wohnung', 'drei Tage'])
    const s3 = sentenceWith(paragraphChunks(text, 3), ['Anmeldung', 'drei Tagen'])
    const s4 = sentenceWith(paragraphChunks(text, 4), ['Abmeldung', 'drei Tagen'])
    const section5 = paragraphChunks(text, 5)
    const s5a = sentenceWith(section5, ['24 Stunden'])
    const s5b = sentenceWith(section5, ['zwei Monate'])
    const s5c = sentenceWith(section5, ['Familie'])
    const s5d = sentenceWith(section5, ['Reisegruppe'])
    const s10 = sentenceWith(paragraphChunks(text, 10), ['Gästeverzeichnis', 'sieben Jahre'])
    const rules = [
      rule('k5_01_s2_three_day_exception', s2),
      rule('k5_01_s3_registration_deadline', s3),
      rule('k5_01_s4_deregistration_deadline', s4),
      rule('k5_01_s5_lodging_24_hours', s5a),
      rule('k5_01_s5_over_two_months', s5b),
      rule('k5_01_s5_family', s5c),
      rule('k5_01_s5_group', s5d),
      rule('k5_01_s10_operator_register', s10),
    ]
    return result(rules, [s2, s3, s4, s5a, s5b, s5c, s5d, s10])
  }
  if (evidenceId === 'K5-02') {
    const sentence = sentenceWith([text], ['gebührenfrei', 'Meldezettel', 'Unterschrift'])
    return result([rule('k5_02_fee_free_registration_sentence', sentence)], [sentence])
  }
  if (evidenceId === 'K5-03') {
    const register = sentenceWith([text], ['Gästeverzeichnis'])
    const localTax = sentenceWith([text], ['Ortstaxe'])
    const tourismTax = sentenceWith([text], ['Fremdenverkehrsabgabe'])
    const rules = [
      rule('k5_03_guest_register_sentence', register),
      rule('k5_03_ortstaxe_sentence', localTax),
      rule('k5_03_fremdenverkehrsabgabe_sentence', tourismTax),
    ]
    return result(rules, [register, localTax, tourismTax])
  }
  if (evidenceId === 'K6-01') {
    const consent = consecutivePair(text, ['Reisedokument', 'gesetzlichen Vertreter', 'Zustimmung', 'empfohlen'])
    return result([rule('k6_01_minor_consent_passage', consent)], [consent])
  }
  if (evidenceId === 'K6-02') {
    const annex = sliceUntil(text, 'Annex VII', ' Article ').find(chunk => ordered(chunk, ['6.1', '6.2', '6.3'])) ?? null
    const article = sliceUntil(text, 'Article 32', ' Article 33').find(chunk => hasToken(chunk, 'internal borders') && hasToken(chunk, 'reintroduced')) ?? null
    const rules = [
      rule('k6_02_annex_vii_points_6_1_to_6_3', annex),
      rule('k6_02_article_32_internal_borders', article),
    ]
    return result(rules, [annex, article])
  }
  return result([{ id: 'evidence_not_in_passage_contract', status: 'FAIL' }], [])
}
