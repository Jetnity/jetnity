import { createHash } from 'node:crypto'

// Keep this normalization and the section rules in lockstep with
// official_v3_at_private.normalize_official_html_v3 and passage_rules_v3.
// A disposable PostgreSQL test compares the two on the same fixtures.

const BLOCKS = ['script', 'style', 'noscript', 'nav', 'header', 'footer']

// Offsets are 0-based UTF-8 byte offsets into the normalized text, end exclusive.
// They are not UTF-16 code-unit indexes and they are not an approval pin.
export const NORMALIZATION_CONTRACT = 'official-html-v1'
export const PASSAGE_DIAGNOSTIC_CONTRACT = 'passage-diagnostic-v1'
// boundary-v1: a word character is an ASCII letter or digit, underscore, or ÄÖÜäöü.
// Negation particles are whole words in the lowercased text. not_applicable is one word.
export const BOUNDARY_CONTRACT = 'boundary-v1'
// Finite bounds applied before a mark is kept. The 30-candidate limit stays.
// 96 raw tokens cover 65 cross-references plus the five real sections and still stop.
export const PASSAGE_INPUT_BYTE_BOUND = 8388608
export const PASSAGE_RAW_TOKEN_BOUND = 96
export const PASSAGE_REAL_CANDIDATE_LIMIT = 30
export const SECTION_STRUCTURE_CONTRACT = 'section-structure-v1'
// The public sanitized record does not contain the opening element, its anchor
// attribute, or the next-section boundary for these three evidence ids.
// Until Work supplies that skeleton, the findings stay section-absent. This is
// not an invented heading and not a keyword search.
export const SECTION_STRUCTURE_METADATA_REQUIRED = Object.freeze({
  contract: SECTION_STRUCTURE_CONTRACT,
  status: 'HOLD',
  evidence: Object.freeze(['K5-02', 'K5-03', 'K6-01']),
  reason: 'public_sanitized_html_skeleton_absent',
  required: Object.freeze([
    'opening element local name and the exact attribute that carries the section anchor, copied from the sanitized original',
    'closing boundary as the next source anchor, not a caller-supplied alias',
    'one sanitized navigation or contents hit that must stay outside the section',
    'one sanitized repeated label that must stay FAIL',
  ]),
  notAuthorized: Object.freeze(['invented heading text', 'global keyword search', 'caller alias']),
})
const WORD_AFTER = /[0-9A-Za-zÄÖÜäöü_]/
const WORD_LOWER = /[0-9a-zäöü_]/
const NEGATION = /(?:^|[^0-9a-zäöü_])(?:nicht|keinen|keinem|keiner|keine|kein|never|not)(?=$|[^0-9a-zäöü_])/
const TOC_PREVIOUS = new Set(['inhaltsverzeichnis', 'inhalt', 'contents', 'inhaltsübersicht'])
const CITE_PREVIOUS = new Set([
  'gemäß', 'gemäss', 'gemaess', 'nach', 'siehe', 'vgl', 'vergleiche', 'laut',
  'des', 'der', 'den', 'dem', 'im', 'vom', 'zum', 'zufolge', 'entgegen', 'aufgrund', 'samt', 'idf',
  'see', 'under', 'pursuant', 'of', 'in',
])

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
    if ((before === ' ' || before === '\n') && !WORD_AFTER.test(after)) hits.push(at)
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
    if (!WORD_LOWER.test(before) && !WORD_LOWER.test(after)) return true
    from = at + needle.length
  }
  return false
}

function wordAt(text, index, direction) {
  if (direction < 0) {
    let i = index
    while (i >= 0 && text[i] === ' ') i -= 1
    if (i < 0) return ''
    const end = i
    while (i >= 0 && WORD_AFTER.test(text[i])) i -= 1
    return text.slice(i + 1, end + 1).toLowerCase()
  }
  let i = index
  while (i < text.length && text[i] === ' ') i += 1
  const start = i
  while (i < text.length && WORD_AFTER.test(text[i])) i += 1
  return text.slice(start, i).toLowerCase()
}

// real: a uniquely structured norm start. absatz / crossref / toc are not starts.
export function markClass(text, at, length) {
  const next = wordAt(text, at + length, 1)
  if (next === 'abs' || next === 'absatz') return 'absatz'
  const prev = wordAt(text, at - 1, -1)
  if (TOC_PREVIOUS.has(prev)) return 'toc'
  if (CITE_PREVIOUS.has(prev)) return 'crossref'
  const rest = text.slice(at + length)
  const nextSection = rest.search(/§ \d/)
  const chunk = nextSection < 0 ? rest : rest.slice(0, nextSection)
  if (!/[.!?]/.test(chunk)) return 'toc'
  return 'real'
}

function boundedLabelHits(text, label, cap) {
  const hits = []
  let from = 0
  while (from <= text.length) {
    const at = text.indexOf(label, from)
    if (at < 0) break
    const before = at === 0 ? ' ' : text[at - 1]
    const after = text[at + label.length] ?? ' '
    if ((before === ' ' || before === '\n') && !WORD_AFTER.test(after)) {
      hits.push(at)
      if (hits.length > cap) return { capped: true, hits }
    }
    from = at + label.length
  }
  return { capped: false, hits }
}

function sliceNormSection(text, at, label) {
  const rest = text.slice(at + label.length)
  const next = rest.search(/§ \d/)
  return `${label}${next < 0 ? rest : rest.slice(0, next)}`.trim()
}

function k5Sections(text) {
  if (Buffer.byteLength(text, 'utf8') > PASSAGE_INPUT_BYTE_BOUND) return { limited: true, byNumber: new Map() }
  const byNumber = new Map()
  let raw = 0
  let realCount = 0
  for (const number of [2, 3, 4, 5, 10]) {
    const label = `§ ${number}`
    const scanned = boundedLabelHits(text, label, PASSAGE_RAW_TOKEN_BOUND - raw)
    raw += scanned.hits.length
    if (scanned.capped || raw > PASSAGE_RAW_TOKEN_BOUND) return { limited: true, byNumber }
    const real = scanned.hits.filter(at => markClass(text, at, label.length) === 'real')
    realCount += real.length
    if (realCount > PASSAGE_REAL_CANDIDATE_LIMIT) return { limited: true, byNumber }
    byNumber.set(number, real.map(at => sliceNormSection(text, at, label)))
  }
  return { limited: false, byNumber }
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
  const scanned = boundedLabelHits(text, startLabel, PASSAGE_REAL_CANDIDATE_LIMIT)
  if (scanned.capped) return { limited: true, sections: [] }
  const hits = scanned.hits.filter(at => markClass(text, at, startLabel.length) === 'real')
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
  return NEGATION.test(sentence.toLowerCase())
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
  if (matches.length > 1) return { state: 'ambiguous', sentences: matches }
  if (matches.length === 1) return { state: 'hold', sentence: matches[0], sentences: matches }
  return { state: 'fail', sentences: [] }
}

function locateSpan(full, passage) {
  if (!passage) return null
  const first = full.indexOf(passage)
  if (first < 0 || full.indexOf(passage, first + 1) >= 0) return null
  const startOffset = Buffer.byteLength(full.slice(0, first), 'utf8')
  const endOffset = startOffset + Buffer.byteLength(passage, 'utf8')
  const recovered = Buffer.from(full, 'utf8').subarray(startOffset, endOffset)
  if (recovered.toString('utf8') !== passage) return null
  return {
    startOffset,
    endOffset,
    sha256: createHash('sha256').update(recovered).digest('hex'),
    bytes: recovered.length,
  }
}

export function canonicalRuleText(rule) {
  return [
    PASSAGE_DIAGNOSTIC_CONTRACT,
    rule.id,
    rule.status,
    rule.sectionId ?? '-',
    rule.location,
    ...rule.spans.map(span => `${span.startOffset} ${span.endOffset} ${span.sha256}`),
  ].join('\n')
}

function boundedPoint(text, at, length) {
  const before = at === 0 ? '' : text[at - 1]
  const after = text[at + length] ?? ''
  return !WORD_AFTER.test(before) && !WORD_AFTER.test(after)
}

function pointHits(text, label) {
  const hits = []
  let from = 0
  while (from < text.length) {
    const at = text.indexOf(label, from)
    if (at < 0) break
    if (boundedPoint(text, at, label.length) && markClass(text, at, label.length) === 'real') hits.push(at)
    if (hits.length > PASSAGE_REAL_CANDIDATE_LIMIT) return hits
    from = at + 1
  }
  return hits
}

function pointSlice(text, label) {
  const hits = pointHits(text, label)
  if (hits.length !== 1) return ''
  const at = hits[0]
  const re = /[0-9]+\.[0-9]+/g
  re.lastIndex = at + label.length
  let next = -1
  let match
  while ((match = re.exec(text))) {
    if (boundedPoint(text, match.index, match[0].length)) {
      next = match.index
      break
    }
  }
  return text.slice(at, next < 0 ? text.length : next)
}

const IDENTITY_GAP = 'passage_identity_not_verified'

function assessed(rules) {
  const failures = rules.filter(rule => rule.status === 'FAIL').map(rule => rule.id)
  const parts = rules.filter(rule => rule.spans.length > 0).map(rule => canonicalRuleText(rule))
  return {
    gap: failures[0] ?? IDENTITY_GAP,
    failures,
    legal: 'NOT_RUN',
    passage: null,
    passageSha256: null,
    approvalPin: null,
    normalizationContract: NORMALIZATION_CONTRACT,
    contractVersion: 1,
    originalIdentity: 'NOT_RUN',
    originalUrl: null,
    originalEdition: null,
    originalRetrievedAt: null,
    originalBytes: null,
    originalSha256: null,
    diagnosticRole: parts.length ? 'diagnostic_not_approval_pin' : 'NOT_RUN',
    diagnosticSha256: parts.length ? createHash('sha256').update(parts.join('\n---\n'), 'utf8').digest('hex') : null,
    rules,
  }
}

function finishRule(id, requested, sectionId, passages, fullText, kind) {
  const list = (passages || []).filter(passage => passage && passage.length > 0)
  const spans = []
  let unlocatable = false
  let misordered = false
  for (const passage of list) {
    const span = locateSpan(fullText, passage)
    if (!span) {
      unlocatable = true
      break
    }
    spans.push(span)
  }
  for (let index = 1; index < spans.length; index += 1) {
    if (spans[index].startOffset < spans[index - 1].endOffset) {
      misordered = true
      spans.length = 0
      break
    }
  }
  let status = 'FAIL'
  let location = 'absent'
  let kept = []
  if (kind === 'none' || list.length === 0) {
    location = 'absent'
  } else if (misordered) {
    location = 'overlapping_order'
  } else if (unlocatable) {
    location = 'ambiguous_span'
  } else if (kind === 'single' && spans.length === 1) {
    location = 'unique'
    status = requested === 'HOLD' ? 'HOLD' : 'FAIL'
    kept = spans
  } else if (kind === 'single' && spans.length > 1) {
    location = 'multiple'
    kept = spans
  } else if (kind === 'parts') {
    location = 'parts'
    status = requested === 'HOLD' ? 'HOLD' : 'FAIL'
    kept = spans
  } else {
    location = 'ambiguous_span'
  }
  const rule = {
    id,
    status,
    sectionId: sectionId ?? null,
    contractVersion: 1,
    coordinateUnit: 'utf8-byte',
    offsetBase: 0,
    end: 'exclusive',
    location,
    spans: kept,
    diagnosticRole: kept.length ? 'diagnostic_not_approval_pin' : 'NOT_RUN',
    diagnosticBytes: kept.length ? kept.reduce((sum, span) => sum + span.bytes, 0) : null,
    approvalPin: null,
  }
  rule.diagnosticSha256 = kept.length ? createHash('sha256').update(canonicalRuleText(rule), 'utf8').digest('hex') : null
  return rule
}

function holdRule(id, found, sectionId, fullText) {
  if (found.state === 'hold') return finishRule(id, 'HOLD', sectionId, found.sentences, fullText, 'single')
  if (found.state === 'ambiguous') return finishRule(id, 'FAIL', sectionId, found.sentences, fullText, 'single')
  return finishRule(id, 'FAIL', sectionId, [], fullText, 'none')
}

function holdSection(id, chunks, required, forbidden, sectionId, fullText) {
  const found = proposition(chunks, required, forbidden)
  // More than one real section start is not a unique norm section. Do not hold it.
  if (chunks.length !== 1 && found.state === 'hold') return finishRule(id, 'FAIL', sectionId, [], fullText, 'none')
  return holdRule(id, found, sectionId, fullText)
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
    'unit=utf8-byte',
    `location=${rule.location}`,
    `spans=${rule.spans.length ? rule.spans.map(span => `${span.startOffset}-${span.endOffset}:${span.sha256}`).join(',') : 'none'}`,
    'approvalPin=null',
  ].join(' '))
  lines.push('SUMMARY legal_pass=0 real_original_extraction=NOT_RUN')
  return lines
}

function limitRule() {
  return assessed([finishRule('passage_search_limit', 'FAIL', null, [], '', 'none')])
}

export function evaluateEvidence(evidenceId, html) {
  if (Buffer.byteLength(html ?? '', 'utf8') > PASSAGE_INPUT_BYTE_BOUND) return limitRule()
  const text = normalizeOfficialHtml(html)
  if (Buffer.byteLength(text, 'utf8') > PASSAGE_INPUT_BYTE_BOUND) return limitRule()
  if (evidenceId === 'K5-01') {
    const found = k5Sections(text)
    if (found.limited) return limitRule()
    const chunks = number => found.byNumber.get(number) ?? []
    const rules = [
      holdSection('k5_01_s2_three_day_exception', chunks(2), ['Wohnung', 'drei Tage', 'ausgenommen'], ['nicht ausgenommen'], '§ 2', text),
      holdSection('k5_01_s3_registration_deadline', chunks(3), ['Anmeldung', 'binnen drei Tagen'], ['nicht binnen'], '§ 3', text),
      holdSection('k5_01_s4_deregistration_deadline', chunks(4), ['Abmeldung', 'binnen drei Tagen'], ['nicht binnen'], '§ 4', text),
      holdSection('k5_01_s5_lodging_24_hours', chunks(5), ['Beherbergungsgäste', '24 Stunden'], ['nicht binnen'], '§ 5', text),
      holdSection('k5_01_s5_over_two_months', chunks(5), ['zwei Monate', 'zusätzlich'], ['nicht zusätzlich'], '§ 5', text),
      holdSection('k5_01_s5_family', chunks(5), ['Familie', 'gemeinsam'], [], '§ 5', text),
      holdSection('k5_01_s5_group', chunks(5), ['Reisegruppe', 'Sammelliste'], [], '§ 5', text),
      holdSection('k5_01_s10_operator_register', chunks(10), ['Betreiber', 'Gästeverzeichnis', 'sieben Jahre'], [], '§ 10', text),
    ]
    return assessed(rules)
  }
  if (evidenceId === 'K5-02') {
    const found = headingSections(text, 'Wohnsitzanmeldung', ['Gästeverzeichnis', 'Minderjährige'])
    if (found.limited) return limitRule()
    if (found.sections.length === 0) return assessed([finishRule('k5_02_section_absent', 'FAIL', 'Wohnsitzanmeldung', [], text, 'none')])
    return assessed([holdRule('k5_02_fee_free_registration_sentence', proposition(found.sections, ['gebührenfrei', 'Meldezettel', 'Unterschrift'], ['nicht gebührenfrei']), 'Wohnsitzanmeldung', text)])
  }
  if (evidenceId === 'K5-03') {
    const found = headingSections(text, 'Gästeverzeichnis', ['Minderjährige', 'Wohnsitzanmeldung'])
    if (found.limited) return limitRule()
    if (found.sections.length === 0) return assessed([finishRule('k5_03_section_absent', 'FAIL', 'Gästeverzeichnis', [], text, 'none')])
    return assessed([
      holdRule('k5_03_guest_register_duty', proposition(found.sections, ['Gästeverzeichnis', 'führen'], []), 'Gästeverzeichnis', text),
      holdRule('k5_03_ortstaxe_sentence', proposition(found.sections, ['Ortstaxe', 'lokalem Recht'], ['keine Einreiseformulare']), 'Gästeverzeichnis', text),
      holdRule('k5_03_fremdenverkehrsabgabe_sentence', proposition(found.sections, ['Fremdenverkehrsabgabe', 'lokal'], ['keine Einreiseformulare']), 'Gästeverzeichnis', text),
    ])
  }
  if (evidenceId === 'K6-01') {
    const found = headingSections(text, 'Minderjährige', ['Annex VII', 'Wohnsitzanmeldung'])
    if (found.limited) return limitRule()
    if (found.sections.length === 0) return assessed([finishRule('k6_01_section_absent', 'FAIL', 'Minderjährige', [], text, 'none')])
    if (found.sections.some(chunk => chunk.includes('nicht empfohlen') || chunk.includes('keine Zustimmung') || chunk.includes('gültig'))) {
      return assessed([finishRule('k6_01_consent_negated_or_wrong_topic', 'FAIL', 'Minderjährige', [], text, 'none')])
    }
    return assessed([holdRule('k6_01_minor_consent_passage', proposition(found.sections, ['unter 18', 'eigenes Reisedokument', 'ohne gesetzlichen Vertreter', 'formlose Zustimmung', 'empfohlen'], []), 'Minderjährige', text)])
  }
  if (evidenceId === 'K6-02') {
    const annexFound = plainSections(text, 'Annex VII', ' Article ')
    const articleFound = plainSections(text, 'Article 32', ' Article 33')
    if (annexFound.limited || articleFound.limited) return limitRule()
    const annexes = annexFound.sections.filter(chunk => {
      const one = pointSlice(chunk, '6.1')
      const two = pointSlice(chunk, '6.2')
      const three = pointSlice(chunk, '6.3')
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
    if (annexes.length > 1 || articles.length > 1) return assessed([finishRule('k6_02_section_ambiguous', 'FAIL', 'Annex VII', [], text, 'none')])
    const annex = annexes[0] ?? ''
    const points = annex ? [pointSlice(annex, '6.1'), pointSlice(annex, '6.2'), pointSlice(annex, '6.3')].filter(Boolean) : []
    const articleSentences = articles[0] ? splitSentences(articles[0]).filter(item => ['internal borders', 'reintroduced', 'apply'].every(token => hasToken(item, token)) && !sentenceNegated(item)) : []
    return assessed([
      finishRule('k6_02_annex_vii_points_6_1_to_6_3', points.length === 3 ? 'HOLD' : 'FAIL', 'Annex VII', points, text, points.length === 3 ? 'parts' : 'none'),
      finishRule('k6_02_article_32_internal_borders', articleSentences.length === 1 ? 'HOLD' : 'FAIL', 'Article 32', articleSentences, text, 'single'),
    ])
  }
  return assessed([finishRule('evidence_not_in_passage_contract', 'FAIL', null, [], '', 'none')])
}
