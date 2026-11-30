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
  s = s.replace(/<h[1-6][^>]*>/gi, ' ¶ ')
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
  const hay = sentence.toLowerCase()
  const needle = token.toLowerCase()
  let from = 0
  while (from <= hay.length) {
    const at = hay.indexOf(needle, from)
    if (at < 0) return false
    const before = at === 0 ? ' ' : hay[at - 1]
    const after = hay[at + needle.length] ?? ' '
    if (!/[0-9a-zäöü]/.test(before) && !/[0-9a-zäöü]/.test(after)) return true
    from = at + needle.length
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

function plainSections(text, startLabel, endLabel) {
  const hits = findHeading(text, startLabel)
  if (hits.length > 30) return { limited: true, sections: [] }
  return {
    limited: false,
    sections: hits.map(at => {
      const rest = text.slice(at)
      const cut = rest.indexOf(endLabel, startLabel.length)
      return rest.slice(0, cut < 0 ? rest.length : cut).trim()
    }),
  }
}

function headingSections(text, startLabel, endLabels) {
  const marker = `¶ ${startLabel}`
  const hits = findHeading(text, marker)
  if (hits.length > 30) return { limited: true, sections: [] }
  return {
    limited: false,
    sections: hits.map(at => {
      let end = text.length
      for (const label of endLabels) {
        const rel = text.indexOf(`¶ ${label}`, at + marker.length)
        if (rel >= 0) end = Math.min(end, rel)
      }
      return text.slice(at, end).trim()
    }),
  }
}

function sentenceNegated(sentence) {
  return /(?:^|[^0-9a-zäöü])(?:nicht|keinen|keinem|keiner|keine|kein|never|not)(?=$|[^0-9a-zäöü])/.test(sentence.toLowerCase())
}

function proposition(chunks, required, forbidden) {
  const matches = []
  for (const chunk of chunks) {
    for (const sentence of splitSentences(chunk)) {
      const affirmed = required.every(token => hasToken(sentence, token))
        && forbidden.every(token => !sentence.includes(token))
        && !sentenceNegated(sentence)
      if (affirmed) matches.push(sentence)
    }
  }
  if (matches.length > 1) return { state: 'ambiguous' }
  if (matches.length === 1) return { state: 'hold', sentence: matches[0] }
  return { state: 'fail' }
}

function pointText(chunk, start, end) {
  const at = chunk.indexOf(start)
  if (at < 0) return ''
  const next = chunk.indexOf(end, at + start.length)
  return chunk.slice(at, next < 0 ? chunk.length : next)
}

const IDENTITY_GAP = 'passage_identity_not_verified'

function assessed(rules, sections = []) {
  const failures = rules.filter(rule => rule.status === 'FAIL').map(rule => rule.id)
  const located = sections.filter(section => section && section.length > 0).join('\n')
  return {
    gap: failures[0] ?? IDENTITY_GAP,
    failures,
    legal: 'NOT_RUN',
    passage: null,
    passageSha256: null,
    approvalPin: null,
    diagnosticRole: located ? 'diagnostic_not_approval_pin' : 'NOT_RUN',
    diagnosticSha256: located ? createHash('sha256').update(located, 'utf8').digest('hex') : null,
    rules,
  }
}

function ruleRecord(id, status, sectionId, text, fullText = '') {
  const located = text || ''
  const start = located ? fullText.indexOf(located) : -1
  return {
    id,
    status,
    sectionId: sectionId ?? null,
    startOffset: start >= 0 ? start : null,
    endOffset: start >= 0 ? start + located.length : null,
    diagnosticRole: located ? 'diagnostic_not_approval_pin' : 'NOT_RUN',
    diagnosticSha256: located ? createHash('sha256').update(located, 'utf8').digest('hex') : null,
    diagnosticBytes: located ? Buffer.byteLength(located, 'utf8') : null,
    approvalPin: null,
  }
}

function holdRule(id, found, sectionId, sectionText, fullText) {
  if (found.state === 'ambiguous') return ruleRecord(`${id}_ambiguous`, 'FAIL', sectionId, sectionText, fullText)
  return ruleRecord(id, found.state === 'hold' ? 'HOLD' : 'FAIL', sectionId, sectionText, fullText)
}

export function formatPassageDiagnostic(evidenceId, verdict) {
  const lines = verdict.rules.map(rule => [
    evidenceId,
    rule.sectionId ?? '-',
    rule.id,
    rule.status,
    'legal=NOT_RUN',
    `role=${rule.diagnosticRole ?? 'NOT_RUN'}`,
    `sha256=${rule.diagnosticSha256 ?? 'none'}`,
    `bytes=${rule.diagnosticBytes ?? 0}`,
    `start=${rule.startOffset ?? 'none'}`,
    `end=${rule.endOffset ?? 'none'}`,
    'approvalPin=null',
  ].join(' '))
  lines.push('SUMMARY legal_pass=0 real_original_extraction=NOT_RUN')
  return lines
}

function limitRule() {
  return assessed([ruleRecord('passage_search_limit', 'FAIL', null, '')])
}

export function evaluateEvidence(evidenceId, html) {
  const text = normalizeOfficialHtml(html)
  if (evidenceId === 'K5-01') {
    const chunk = (number) => paragraphChunks(text, number).join('\n')
    const sections = [2, 3, 4, 5, 10].flatMap(number => paragraphChunks(text, number))
    if (sections.length > 30) return limitRule()
    const rules = [
      holdRule('k5_01_s2_three_day_exception', proposition(paragraphChunks(text, 2), ['Wohnung', 'drei Tage', 'ausgenommen'], ['nicht ausgenommen']), '§ 2', chunk(2), text),
      holdRule('k5_01_s3_registration_deadline', proposition(paragraphChunks(text, 3), ['Anmeldung', 'binnen drei Tagen'], ['nicht binnen']), '§ 3', chunk(3), text),
      holdRule('k5_01_s4_deregistration_deadline', proposition(paragraphChunks(text, 4), ['Abmeldung', 'binnen drei Tagen'], ['nicht binnen']), '§ 4', chunk(4), text),
      holdRule('k5_01_s5_lodging_24_hours', proposition(paragraphChunks(text, 5), ['Beherbergungsgäste', '24 Stunden'], ['nicht binnen']), '§ 5', chunk(5), text),
      holdRule('k5_01_s5_over_two_months', proposition(paragraphChunks(text, 5), ['zwei Monate', 'zusätzlich'], ['nicht zusätzlich']), '§ 5', chunk(5), text),
      holdRule('k5_01_s5_family', proposition(paragraphChunks(text, 5), ['Familie', 'gemeinsam'], []), '§ 5', chunk(5), text),
      holdRule('k5_01_s5_group', proposition(paragraphChunks(text, 5), ['Reisegruppe', 'Sammelliste'], []), '§ 5', chunk(5), text),
      holdRule('k5_01_s10_operator_register', proposition(paragraphChunks(text, 10), ['Betreiber', 'Gästeverzeichnis', 'sieben Jahre'], []), '§ 10', chunk(10), text),
    ]
    return assessed(rules, sections)
  }
  if (evidenceId === 'K5-02') {
    const found = headingSections(text, 'Wohnsitzanmeldung', ['Gästeverzeichnis', 'Minderjährige'])
    if (found.limited) return limitRule()
    const sectionText = found.sections.join('\n')
    if (found.sections.length === 0) return assessed([ruleRecord('k5_02_section_absent', 'FAIL', 'Wohnsitzanmeldung', '')])
    return assessed([holdRule('k5_02_fee_free_registration_sentence', proposition(found.sections, ['gebührenfrei', 'Meldezettel', 'Unterschrift'], ['nicht gebührenfrei']), 'Wohnsitzanmeldung', sectionText, text)], found.sections)
  }
  if (evidenceId === 'K5-03') {
    const found = headingSections(text, 'Gästeverzeichnis', ['Minderjährige', 'Wohnsitzanmeldung'])
    if (found.limited) return limitRule()
    const sectionText = found.sections.join('\n')
    if (found.sections.length === 0) return assessed([ruleRecord('k5_03_section_absent', 'FAIL', 'Gästeverzeichnis', '')])
    return assessed([
      holdRule('k5_03_guest_register_duty', proposition(found.sections, ['Gästeverzeichnis', 'führen'], []), 'Gästeverzeichnis', sectionText, text),
      holdRule('k5_03_ortstaxe_sentence', proposition(found.sections, ['Ortstaxe', 'lokalem Recht'], ['keine Einreiseformulare']), 'Gästeverzeichnis', sectionText, text),
      holdRule('k5_03_fremdenverkehrsabgabe_sentence', proposition(found.sections, ['Fremdenverkehrsabgabe', 'lokal'], ['keine Einreiseformulare']), 'Gästeverzeichnis', sectionText, text),
    ], found.sections)
  }
  if (evidenceId === 'K6-01') {
    const found = headingSections(text, 'Minderjährige', ['Annex VII', 'Wohnsitzanmeldung'])
    if (found.limited) return limitRule()
    const sectionText = found.sections.join('\n')
    if (found.sections.length === 0) return assessed([ruleRecord('k6_01_section_absent', 'FAIL', 'Minderjährige', '')])
    if (found.sections.some(chunk => chunk.includes('nicht empfohlen') || chunk.includes('keine Zustimmung') || chunk.includes('gültig'))) {
      return assessed([ruleRecord('k6_01_consent_negated_or_wrong_topic', 'FAIL', 'Minderjährige', sectionText, text)], found.sections)
    }
    return assessed([holdRule('k6_01_minor_consent_passage', proposition(found.sections, ['unter 18', 'eigenes Reisedokument', 'ohne gesetzlichen Vertreter', 'formlose Zustimmung', 'empfohlen'], []), 'Minderjährige', sectionText, text)], found.sections)
  }
  if (evidenceId === 'K6-02') {
    const annexFound = plainSections(text, 'Annex VII', ' Article ')
    const articleFound = plainSections(text, 'Article 32', ' Article 33')
    if (annexFound.limited || articleFound.limited) return limitRule()
    const annexes = annexFound.sections.filter(chunk => {
      const one = pointText(chunk, '6.1', '6.2')
      const two = pointText(chunk, '6.2', '6.3')
      const three = pointText(chunk, '6.3', ' Article ')
      return hasToken(one, 'accompanied') && hasToken(one, 'external') && hasToken(two, 'custody') && hasToken(three, 'unaccompanied')
        && !sentenceNegated(one) && !sentenceNegated(two) && !sentenceNegated(three)
    })
    const articles = articleFound.sections.filter(chunk => {
      const sentences = splitSentences(chunk)
      const tokens = ['internal borders', 'reintroduced', 'apply']
      const affirmed = sentences.filter(item => tokens.every(token => hasToken(item, token)) && !sentenceNegated(item))
      const negated = sentences.filter(item => tokens.every(token => hasToken(item, token)) && sentenceNegated(item))
      return affirmed.length === 1 && negated.length === 0
    })
    const annexText = annexes[0] ?? ''
    const articleText = articles[0] ?? ''
    if (annexes.length > 1 || articles.length > 1) return assessed([ruleRecord('k6_02_section_ambiguous', 'FAIL', 'Annex VII', '')])
    return assessed([
      ruleRecord('k6_02_annex_vii_points_6_1_to_6_3', annexes.length === 1 ? 'HOLD' : 'FAIL', 'Annex VII', annexText, text),
      ruleRecord('k6_02_article_32_internal_borders', articles.length === 1 ? 'HOLD' : 'FAIL', 'Article 32', articleText, text),
    ], [annexText, articleText].filter(Boolean))
  }
  return assessed([ruleRecord('evidence_not_in_passage_contract', 'FAIL', null, '')])
}
