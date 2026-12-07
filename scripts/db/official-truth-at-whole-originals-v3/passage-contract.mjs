import { createHash } from 'node:crypto'
import { checkBindingPackage, hasDuplicateJsonKeys } from './binding-check.mjs'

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
export const SECTION_STRUCTURE_CONTRACT = 'section-structure-v2'
export const OFFSET_SPACE = 'raw-html-v1'
// Work 03.12.2026 named the elements and ids. Raw byte windows from that
// report are not checker pins. Spans below are raw UTF-8 offsets of the
// structural element, not offsets into normalized text.
export const SECTION_STRUCTURE_METADATA_REQUIRED = Object.freeze({
  contract: SECTION_STRUCTURE_CONTRACT,
  offsetSpace: OFFSET_SPACE,
  evidence: Object.freeze(['K5-01', 'K5-02', 'K5-03', 'K6-01', 'K6-02']),
  anchors: Object.freeze([
    'h2.onlyScreenreader plus the following h5 paragraph number',
    'h2#Fristen h2#Verfahrensablauf h2#Kosten',
    'div#content h1',
    'h2#header-einreise-sktv4d',
    'div#anx_VII p.title-annex-1',
  ]),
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
    offsetSpace: OFFSET_SPACE,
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

const STRUCTURAL_TAG_BOUND = 500000
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

function byteIndex(html, index) {
  return Buffer.byteLength(html.slice(0, index), 'utf8')
}

function sliceBytes(html, start, end) {
  return Buffer.from(html, 'utf8').subarray(start, end).toString('utf8')
}

function spanFrom(html, start, end) {
  if (start == null || end == null || end <= start) return null
  const recovered = Buffer.from(html, 'utf8').subarray(start, end)
  return {
    startOffset: start,
    endOffset: end,
    sha256: createHash('sha256').update(recovered).digest('hex'),
    bytes: recovered.length,
  }
}

function rawParagraphTokens(html) {
  const re = /§\s*\d+/g
  let count = 0
  while (re.exec(html)) {
    count += 1
    if (count > PASSAGE_RAW_TOKEN_BOUND) return count
  }
  return count
}

function attrValue(source, name) {
  const matched = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(source)
  return matched ? (matched[1] ?? matched[2] ?? matched[3] ?? '') : ''
}

function commentSpans(html) {
  const spans = []
  let from = 0
  while (from < html.length) {
    const start = html.indexOf('<!--', from)
    if (start < 0) break
    const end = html.indexOf('-->', start + 4)
    const stop = end < 0 ? html.length : end + 3
    spans.push([start, stop])
    if (spans.length > 100000) return { limited: true, spans }
    from = stop
  }
  return { limited: false, spans }
}

function stripComments(value) {
  return (value ?? '').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<!--[\s\S]*$/g, ' ')
}

function visibleClause(value) {
  return stripComments(value)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function says(value, statement) {
  return statement.test(visibleClause(value))
}

function parseElements(html) {
  const comments = commentSpans(html)
  if (comments.limited) return { limited: true, elements: [] }
  const elements = []
  const stack = []
  const re = /<(\/?)([A-Za-z][A-Za-z0-9:-]*)([^>]*)>/g
  let match
  let count = 0
  let commentAt = 0
  while ((match = re.exec(html))) {
    while (commentAt < comments.spans.length && comments.spans[commentAt][1] <= match.index) commentAt += 1
    if (commentAt < comments.spans.length && match.index >= comments.spans[commentAt][0] && match.index < comments.spans[commentAt][1]) continue
    count += 1
    if (count > STRUCTURAL_TAG_BOUND) return { limited: true, elements }
    const closing = match[1] === '/'
    const name = match[2].toLowerCase()
    const attrs = match[3] ?? ''
    if (!closing && (name === 'script' || name === 'style')) {
      const close = new RegExp(`</${name}\\s*>`, 'ig')
      close.lastIndex = re.lastIndex
      const found = close.exec(html)
      re.lastIndex = found ? found.index + found[0].length : html.length
      continue
    }
    const at = byteIndex(html, match.index)
    const openEnd = byteIndex(html, match.index + match[0].length)
    if (!closing) {
      const node = {
        name,
        id: attrValue(attrs, 'id'),
        classes: attrValue(attrs, 'class').toLowerCase().split(/\s+/).filter(Boolean),
        start: at,
        openEnd,
        innerEnd: null,
        end: null,
        parent: stack.length ? stack[stack.length - 1] : null,
      }
      elements.push(node)
      const index = elements.length - 1
      if (!VOID_TAGS.has(name) && !/\/\s*$/.test(attrs)) stack.push(index)
    } else {
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (elements[stack[i]].name === name) {
          elements[stack[i]].innerEnd = at
          elements[stack[i]].end = openEnd
          stack.length = i
          break
        }
      }
    }
  }
  return { limited: false, elements }
}

function inside(elements, index, names) {
  let parent = elements[index].parent
  while (parent != null) {
    if (names.has(elements[parent].name)) return true
    parent = elements[parent].parent
  }
  return false
}

function innerText(html, element) {
  if (!element || element.innerEnd == null) return ''
  return stripComments(sliceBytes(html, element.openEnd, element.innerEnd)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function preparedRule(id, requested, sectionId, spans, kind) {
  const list = (spans || []).filter(Boolean)
  let misordered = false
  const kept = []
  for (const span of list) kept.push(span)
  for (let index = 1; index < kept.length; index += 1) {
    if (kept[index].startOffset < kept[index - 1].endOffset) misordered = true
  }
  let status = 'FAIL'
  let location = 'absent'
  let used = []
  if (kind === 'none' || kept.length === 0) {
    location = 'absent'
    used = []
  } else if (misordered) {
    location = 'overlapping_order'
    used = []
  } else if (kind === 'single' && kept.length === 1) {
    location = 'unique'
    status = requested === 'HOLD' ? 'HOLD' : 'FAIL'
    used = kept
  } else if (kind === 'single') {
    location = 'multiple'
    used = kept
  } else if (kind === 'parts' && kept.length > 0) {
    location = 'parts'
    status = requested === 'HOLD' ? 'HOLD' : 'FAIL'
    used = kept
  } else {
    location = 'ambiguous_span'
  }
  const rule = {
    id,
    status,
    sectionId: sectionId ?? null,
    contractVersion: 1,
    coordinateUnit: 'utf8-byte',
    offsetSpace: OFFSET_SPACE,
    offsetBase: 0,
    end: 'exclusive',
    location,
    spans: used,
    diagnosticRole: used.length ? 'diagnostic_not_approval_pin' : 'NOT_RUN',
    diagnosticBytes: used.length ? used.reduce((sum, span) => sum + span.bytes, 0) : null,
    approvalPin: null,
  }
  rule.diagnosticSha256 = used.length ? createHash('sha256').update(canonicalRuleText(rule), 'utf8').digest('hex') : null
  return rule
}

function paragraphNumber(text) {
  const matched = /§\s*(2|3|4|5|10)(?!\d)/.exec(text)
  return matched ? Number(matched[1]) : null
}

function normSections(html, elements) {
  const starts = []
  for (let index = 0; index < elements.length; index += 1) {
    const element = elements[index]
    if (element.name !== 'h2' || !element.classes.includes('onlyscreenreader')) continue
    if (inside(elements, index, new Set(['table', 'script', 'style', 'nav', 'title']))) continue
    let heading = null
    for (let cursor = index + 1; cursor < elements.length; cursor += 1) {
      if (elements[cursor].name === 'h2') break
      if (elements[cursor].start < element.start) continue
      if (elements[cursor].name === 'h5' && !inside(elements, cursor, new Set(['table', 'script', 'style', 'nav', 'title']))) {
        heading = elements[cursor]
        break
      }
    }
    const number = paragraphNumber(innerText(html, heading))
    if (!number) continue
    let end = Buffer.byteLength(html, 'utf8')
    for (let cursor = index + 1; cursor < elements.length; cursor += 1) {
      const next = elements[cursor]
      if (next.name === 'h2' && next.classes.includes('onlyscreenreader') && !inside(elements, cursor, new Set(['table', 'script', 'style', 'nav', 'title']))) {
        end = next.start
        break
      }
    }
    starts.push({ number, start: element.start, end, index })
    if (starts.length > PASSAGE_REAL_CANDIDATE_LIMIT) return { limited: true, starts }
  }
  return { limited: false, starts }
}

function sectionSlice(html, section) {
  return sliceBytes(html, section.start, section.end)
}

function markedRegion(source, marker) {
  const at = source.indexOf(marker)
  if (at < 0) return ''
  const next = source.slice(at + marker.length).search(/\([123]\)/)
  return next < 0 ? source.slice(at) : source.slice(at, at + marker.length + next)
}

function regionSpan(html, section, marker) {
  const source = sectionSlice(html, section)
  const at = source.indexOf(marker)
  if (at < 0) return null
  const next = source.slice(at + marker.length).search(/\([123]\)/)
  const length = next < 0 ? source.length - at : marker.length + next
  const byteStart = section.start + Buffer.byteLength(source.slice(0, at), 'utf8')
  const byteEnd = byteStart + Buffer.byteLength(source.slice(at, at + length), 'utf8')
  return spanFrom(html, byteStart, byteEnd)
}

function clauseFailsNegation(text) {
  return sentenceNegated(text)
}

const STATEMENT = Object.freeze({
  s2: /meldepflicht gilt nicht für eine unterkunft von höchstens drei tagen/,
  s3: /anmeldung erfolgt innerhalb dreier tage nach der unterkunftnahme/,
  s4: /abmeldung erfolgt innerhalb dreier tage vor oder nach der aufgabe der unterkunft/,
  s5Hours: /meldung erfolgt unverzüglich, spätestens innerhalb von 24 stunden nach dem eintreffen/,
  s5Months: /zusatzmeldung ist bei einem aufenthalt über zwei monate spätestens am dritten tag zu erstatten/,
  s5Family: /mindestens ein gast meldet sich und nennt die verlangten daten der mitreisenden/,
  s5Group: /gruppe von acht gästen mit einem reiseleiter und einer sammelliste samt bestätigung bleibt höchstens zwei wochen gemeinsam im selben betrieb/,
  s10Keep: /betreiber führt das verzeichnis/,
  s10Years: /verzeichnis ist sieben jahre aufzubewahren/,
  deadline: /meldezeit beginnt mit der unterkunftnahme und beträgt drei tage/,
  signature: /meldezettel mit unterschrift/,
  fee: /anmeldung ist gebührenfrei/,
  electronic: /verzeichnis ist elektronisch zu führen/,
  hours24: /registrierung erfolgt spätestens nach 24 stunden/,
  departure: /abmeldung erfolgt bei der abreise/,
  vienna: /ortstaxe von wien ist hier erläutert/,
  consent: /formlose einverständniserklärung wird empfohlen/,
  copies: /kopien werden beschrieben/,
  point61: /accompanied minors at the external border/,
  point62: /custody of the accompanying person/,
  point63: /unaccompanied minors are checked so that they do not leave against the will/,
})
const NATIONAL_TAX = /österreichweit|bundesweit|bundesländer|ganz(?:e[sn]?)? österreich|für ganz österreich|in österreich gilt|einheitlich in österreich/
const PLACE_EXTENSION = /(?:auch|sowie|ebenfalls)\s+in\s+\p{L}/u

function k5Rules(html, elements) {
  if (rawParagraphTokens(html) > PASSAGE_RAW_TOKEN_BOUND) return limitRule()
  const found = normSections(html, elements)
  if (found.limited) return limitRule()
  const byNumber = new Map()
  for (const section of found.starts) {
    const list = byNumber.get(section.number) ?? []
    list.push(section)
    byNumber.set(section.number, list)
  }
  const one = number => (byNumber.get(number) ?? []).length === 1 ? byNumber.get(number)[0] : null
  const section2 = one(2)
  const section3 = one(3)
  const section4 = one(4)
  const section5 = one(5)
  const section10 = one(10)
  const text2 = section2 ? markedRegion(sectionSlice(html, section2), '(2)') : ''
  const item = /<li\b[^>]*>[\s\S]*?<\/li>/i.exec(text2)
  const itemText = item ? visibleClause(item[0]) : ''
  const s2ok = section2 && item && STATEMENT.s2.test(itemText) && !(/ausnahme/.test(itemText) && clauseFailsNegation(itemText.slice(itemText.indexOf('ausnahme'))))
  const s2span = s2ok ? (() => {
    const source = sectionSlice(html, section2)
    const at = source.indexOf(item[0])
    const byteStart = section2.start + Buffer.byteLength(source.slice(0, at), 'utf8')
    return spanFrom(html, byteStart, byteStart + Buffer.byteLength(item[0], 'utf8'))
  })() : null
  const regionText = (section, marker) => section ? visibleClause(markedRegion(sectionSlice(html, section), marker)) : ''
  const s3text = regionText(section3, '(1)')
  const s3ok = STATEMENT.s3.test(s3text) && !clauseFailsNegation(s3text)
  const s4text = regionText(section4, '(1)')
  const s4ok = STATEMENT.s4.test(s4text) && !clauseFailsNegation(s4text)
  const s5abs1 = regionText(section5, '(1)')
  const s5hours = STATEMENT.s5Hours.test(s5abs1) && !clauseFailsNegation(s5abs1)
  const s5abs2 = regionText(section5, '(2)')
  const s5months = STATEMENT.s5Months.test(s5abs2) && !clauseFailsNegation(s5abs2)
  const s5abs3 = regionText(section5, '(3)')
  const familyOk = STATEMENT.s5Family.test(s5abs3) && !/ohne weitere voraussetzung/.test(s5abs3)
  const groupOk = STATEMENT.s5Group.test(s5abs3)
  const s10keep = STATEMENT.s10Keep.test(regionText(section10, '(1)')) && !clauseFailsNegation(regionText(section10, '(1)'))
  const s10years = STATEMENT.s10Years.test(regionText(section10, '(2)')) && !clauseFailsNegation(regionText(section10, '(2)'))
  return assessed([
    preparedRule('k5_01_s2_three_day_exception', s2span ? 'HOLD' : 'FAIL', '§ 2', s2span ? [s2span] : [], s2span ? 'single' : 'none'),
    preparedRule('k5_01_s3_registration_deadline', s3ok ? 'HOLD' : 'FAIL', '§ 3', s3ok ? [regionSpan(html, section3, '(1)')] : [], s3ok ? 'single' : 'none'),
    preparedRule('k5_01_s4_deregistration_deadline', s4ok ? 'HOLD' : 'FAIL', '§ 4', s4ok ? [regionSpan(html, section4, '(1)')] : [], s4ok ? 'single' : 'none'),
    preparedRule('k5_01_s5_lodging_24_hours', s5hours ? 'HOLD' : 'FAIL', '§ 5', s5hours ? [regionSpan(html, section5, '(1)')] : [], s5hours ? 'single' : 'none'),
    preparedRule('k5_01_s5_over_two_months', s5months ? 'HOLD' : 'FAIL', '§ 5', s5months ? [regionSpan(html, section5, '(2)')] : [], s5months ? 'single' : 'none'),
    preparedRule('k5_01_s5_family', familyOk ? 'HOLD' : 'FAIL', '§ 5', familyOk ? [regionSpan(html, section5, '(3)')] : [], familyOk ? 'single' : 'none'),
    preparedRule('k5_01_s5_group', groupOk ? 'HOLD' : 'FAIL', '§ 5', groupOk ? [regionSpan(html, section5, '(3)')] : [], groupOk ? 'single' : 'none'),
    preparedRule('k5_01_s10_operator_register', s10keep && s10years ? 'HOLD' : 'FAIL', '§ 10', s10keep && s10years ? [regionSpan(html, section10, '(1)'), regionSpan(html, section10, '(2)')] : [], s10keep && s10years ? 'parts' : 'none'),
  ])
}

function h2ById(elements, id) {
  return elements.filter((element, index) => element.name === 'h2' && element.id === id && !inside(elements, index, new Set(['script', 'style', 'nav', 'title'])))
}

function windowBetween(html, elements, startId, endId) {
  const starts = h2ById(elements, startId)
  const ends = h2ById(elements, endId)
  if (starts.length !== 1 || ends.length !== 1) return null
  if (ends[0].start <= starts[0].start) return null
  return { start: starts[0].openEnd, end: ends[0].start }
}

function textWindow(html, window) {
  if (!window) return ''
  return stripComments(sliceBytes(html, window.start, window.end)).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function elementOuterByText(html, elements, predicate, root) {
  const found = []
  for (const element of elements) {
    if (!['p', 'li'].includes(element.name)) continue
    if (element.start < root.start || element.start >= root.end) continue
    if (inside(elements, elements.indexOf(element), new Set(['script', 'style', 'nav', 'title']))) continue
    const text = innerText(html, element)
    if (predicate(text)) found.push(spanFrom(html, element.start, element.end ?? element.innerEnd))
  }
  return found.length === 1 ? found[0] : null
}

export const PASSAGE_BINDING_CONTRACT = 'passage-binding-v1'
const SYNTHETIC_BINDING_HTML = '<section id="synthetic-binding"><p id="part-a">PART-A-TEXT.</p><p id="part-b">PART-B-TEXT.</p></section>'
const SYNTHETIC_PARTS = Object.freeze([
  Object.freeze({ id: 'part-a', text: 'PART-A-TEXT.' }),
  Object.freeze({ id: 'part-b', text: 'PART-B-TEXT.' }),
])

function spanOfText(html, text) {
  const at = html.indexOf(text)
  if (at < 0) return null
  return spanFrom(html, byteIndex(html, at), byteIndex(html, at + text.length))
}

function occurrenceCount(html, text) {
  let count = 0
  let from = 0
  while (from <= html.length) {
    const at = html.indexOf(text, from)
    if (at < 0) return count
    count += 1
    from = at + text.length
  }
  return count
}

function authorizedSyntheticContract() {
  const spans = SYNTHETIC_PARTS.map(part => {
    const span = spanOfText(SYNTHETIC_BINDING_HTML, part.text)
    return { ...span, partId: part.id }
  })
  return Object.freeze({
    contractVersion: PASSAGE_BINDING_CONTRACT,
    evidenceId: 'SYNTHETIC-BINDING-1',
    ruleId: 'synthetic_binding_complete',
    sourceUrl: 'https://example.invalid/synthetic-binding',
    legalState: 'SYNTHETIC_NOT_LAW',
    retrievedAt: '2026-12-03T00:00:00Z',
    editorialEdition: 'synthetic-not-a-law',
    originalBytes: Buffer.byteLength(SYNTHETIC_BINDING_HTML, 'utf8'),
    originalSha256: createHash('sha256').update(SYNTHETIC_BINDING_HTML, 'utf8').digest('hex'),
    sectionId: 'synthetic-binding',
    scope: 'synthetic-local',
    modality: 'recommendation',
    requiredParts: Object.freeze(SYNTHETIC_PARTS.map(part => part.id)),
    reviewStatus: 'SYNTHETIC_TECHNICAL_ONLY',
    decisionRef: 'NOT_A_TL_DECISION',
    spans: Object.freeze(spans.map(span => Object.freeze({ ...span }))),
  })
}

export function authorizedPassageContract(evidenceId) {
  if (evidenceId === 'SYNTHETIC-BINDING-1') return authorizedSyntheticContract()
  return Object.freeze({
    contractVersion: PASSAGE_BINDING_CONTRACT,
    evidenceId,
    bindingStatus: 'OPEN',
    sourceUrl: null,
    legalState: 'NOT_RUN',
    retrievedAt: null,
    editorialEdition: null,
    originalBytes: null,
    originalSha256: null,
    sectionId: null,
    scope: null,
    modality: null,
    requiredParts: Object.freeze([]),
    reviewStatus: 'OPEN',
    decisionRef: null,
    spans: Object.freeze([]),
  })
}

const OPEN_RULES = Object.freeze({
  'K5-01': Object.freeze([
    ['k5_01_s2_three_day_exception', '§ 2'],
    ['k5_01_s3_registration_deadline', '§ 3'],
    ['k5_01_s4_deregistration_deadline', '§ 4'],
    ['k5_01_s5_lodging_24_hours', '§ 5'],
    ['k5_01_s5_over_two_months', '§ 5'],
    ['k5_01_s5_family', '§ 5'],
    ['k5_01_s5_group', '§ 5'],
    ['k5_01_s10_operator_register', '§ 10'],
  ]),
  'K5-02': Object.freeze([['k5_02_fee_free_registration_sentence', 'Anmeldung eines neuen Hauptwohnsitzes oder Nebenwohnsitzes']]),
  'K5-03': Object.freeze([
    ['k5_03_guest_register_duty', 'div#content'],
    ['k5_03_registration_24_hours', 'div#content'],
    ['k5_03_departure', 'div#content'],
    ['k5_03_ortstaxe_sentence', 'div#content'],
  ]),
  'K6-01': Object.freeze([['k6_01_minor_consent_passage', 'header-einreise-sktv4d']]),
  'K6-02': Object.freeze([
    ['k6_02_annex_vii_points_6_1_to_6_3', 'Annex VII'],
    ['k6_02_article_32_internal_borders', 'Article 32'],
  ]),
})

function openRule(id, sectionId) {
  return {
    id,
    status: 'HOLD',
    sectionId,
    contractVersion: 1,
    coordinateUnit: 'utf8-byte',
    offsetSpace: OFFSET_SPACE,
    offsetBase: 0,
    end: 'exclusive',
    location: 'open',
    spans: [],
    diagnosticRole: 'NOT_RUN',
    diagnosticBytes: null,
    diagnosticSha256: null,
    approvalPin: null,
  }
}

function bindingEnvelope(gap, rules, identity = 'NOT_RUN') {
  return {
    gap,
    failures: gap === 'technical_binding_not_legal_approval' ? [] : [gap],
    legal: 'NOT_RUN',
    passage: null,
    passageSha256: null,
    approvalPin: null,
    normalizationContract: NORMALIZATION_CONTRACT,
    contractVersion: 1,
    bindingContract: PASSAGE_BINDING_CONTRACT,
    originalIdentity: identity,
    originalUrl: null,
    originalEdition: null,
    originalRetrievedAt: null,
    originalBytes: null,
    originalSha256: null,
    diagnosticRole: rules.some(rule => rule.spans.length > 0) ? 'diagnostic_not_approval_pin' : 'NOT_RUN',
    diagnosticSha256: rules.some(rule => rule.spans.length > 0) ? createHash('sha256').update(rules.filter(rule => rule.spans.length > 0).map(rule => canonicalRuleText(rule)).join('\n---\n'), 'utf8').digest('hex') : null,
    rules,
  }
}

function openBinding(evidenceId) {
  const listed = OPEN_RULES[evidenceId] ?? [['evidence_not_in_passage_contract', null]]
  return bindingEnvelope('passage_binding_open', listed.map(([id, sectionId]) => openRule(id, sectionId)))
}

function stableContract(value) {
  if (Array.isArray(value)) return value.map(stableContract)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, stableContract(value[key])]))
  }
  return value
}

function presentedMismatch(evidenceId, presented) {
  const authorized = authorizedPassageContract(evidenceId)
  if (!presented || typeof presented !== 'object') return 'contract_not_authorized'
  if (presented.contractVersion !== authorized.contractVersion) return 'contract_version_stale'
  if (Object.prototype.hasOwnProperty.call(presented, 'sourceUrl') && presented.sourceUrl !== authorized.sourceUrl) return 'source_changed'
  if (Object.prototype.hasOwnProperty.call(presented, 'scope') && presented.scope !== authorized.scope) return 'scope_mismatch'
  if (presented.decisionRef !== authorized.decisionRef) return 'decision_ref_mismatch'
  if (JSON.stringify(stableContract(presented)) !== JSON.stringify(stableContract(authorized))) return 'contract_not_authorized'
  return null
}

function syntheticBinding(html) {
  const contract = authorizedSyntheticContract()
  const source = html ?? ''
  const rules = [openRule(contract.ruleId, contract.sectionId)]
  const hold = reason => bindingEnvelope(reason, rules, 'SYNTHETIC_NOT_AN_ORIGINAL')
  for (const part of SYNTHETIC_PARTS) {
    if (occurrenceCount(source, part.text) > 1) return hold('passage_binding_ambiguous')
  }
  const bytes = Buffer.from(source, 'utf8')
  const found = []
  for (const expected of contract.spans) {
    if (expected.endOffset > bytes.length || expected.startOffset < 0) return hold('missing_part')
    const recovered = bytes.subarray(expected.startOffset, expected.endOffset)
    const sha256 = createHash('sha256').update(recovered).digest('hex')
    if (sha256 !== expected.sha256 || recovered.length !== expected.bytes) {
      const text = SYNTHETIC_PARTS.find(part => part.id === expected.partId).text
      const at = source.indexOf(text)
      if (at >= 0 && byteIndex(source, at) !== expected.startOffset) return hold('passage_range_mismatch')
      return hold('passage_digest_mismatch')
    }
    found.push({ startOffset: expected.startOffset, endOffset: expected.endOffset, bytes: expected.bytes, sha256 })
  }
  for (let index = 1; index < found.length; index += 1) {
    if (found[index].startOffset < found[index - 1].endOffset) return hold('passage_order_mismatch')
  }
  if (bytes.length !== contract.originalBytes || createHash('sha256').update(bytes).digest('hex') !== contract.originalSha256) return hold('original_changed')
  const bound = preparedRule(contract.ruleId, 'HOLD', contract.sectionId, found, 'parts')
  const verdict = bindingEnvelope('technical_binding_not_legal_approval', [bound], 'SYNTHETIC_NOT_AN_ORIGINAL')
  verdict.originalUrl = contract.sourceUrl
  verdict.originalEdition = contract.editorialEdition
  verdict.originalRetrievedAt = contract.retrievedAt
  verdict.originalBytes = contract.originalBytes
  verdict.originalSha256 = contract.originalSha256
  return verdict
}

export function checkPassageBinding(html, evidenceId, presented = null) {
  const source = html ?? ''
  if (Buffer.byteLength(source, 'utf8') > PASSAGE_INPUT_BYTE_BOUND) return limitRule()
  if (evidenceId === 'CONTRACT-PRESENTATION') {
    let parsed = null
    try { parsed = JSON.parse(source) } catch { parsed = null }
    if (!parsed || typeof parsed !== 'object') return bindingEnvelope('contract_not_authorized', [openRule('contract_binding', 'CONTRACT-PRESENTATION')])
    const reason = presentedMismatch(parsed.evidenceId, parsed)
    return bindingEnvelope(reason ?? 'contract_presentation_is_not_a_document', [openRule('contract_binding', parsed.evidenceId ?? 'CONTRACT-PRESENTATION')])
  }
  if (presented != null) {
    const reason = presentedMismatch(evidenceId, presented)
    if (reason) return bindingEnvelope(reason, [openRule('contract_binding', evidenceId)])
  }
  if (evidenceId === 'SYNTHETIC-BINDING-1') return syntheticBinding(source)
  return openBinding(evidenceId)
}

export function evaluateEvidence(evidenceId, html) {
  const source = html ?? ''
  if (Buffer.byteLength(source, 'utf8') > PASSAGE_INPUT_BYTE_BOUND) return limitRule()
  if (evidenceId === 'BINDING-CANDIDATE') {
    if (hasDuplicateJsonKeys(source)) return checkBindingPackage({ duplicateKeys: true })
    let parsed = null
    try { parsed = JSON.parse(source) } catch { parsed = null }
    return checkBindingPackage(parsed)
  }
  if (evidenceId === 'SYNTHETIC-BINDING-1' || evidenceId === 'CONTRACT-PRESENTATION' || evidenceId === 'K5-01' || evidenceId === 'K5-02' || evidenceId === 'K5-03' || evidenceId === 'K6-01' || evidenceId === 'K6-02') {
    return checkPassageBinding(source, evidenceId, null)
  }
  const parsed = parseElements(source)
  if (parsed.limited) return limitRule()
  const text = normalizeOfficialHtml(source)
  if (Buffer.byteLength(text, 'utf8') > PASSAGE_INPUT_BYTE_BOUND) return limitRule()
  if (evidenceId === 'K5-01') return k5Rules(source, parsed.elements)
  if (evidenceId === 'K5-02') {
    const windows = [
      ['Fristen', 'ZuständigeStelle', textValue => STATEMENT.deadline.test(visibleClause(textValue)) && !sentenceNegated(textValue)],
      ['Verfahrensablauf', 'ErforderlicheUnterlagen', textValue => STATEMENT.signature.test(visibleClause(textValue)) && !sentenceNegated(textValue)],
      ['Kosten', 'ZusätzlicheInformationen', textValue => STATEMENT.fee.test(visibleClause(textValue)) && !sentenceNegated(textValue)],
    ]
    const spans = []
    for (const [startId, endId, predicate] of windows) {
      const region = windowBetween(source, parsed.elements, startId, endId)
      const visible = textWindow(source, region)
      if (!region || !predicate(visible)) return assessed([preparedRule('k5_02_section_absent', 'FAIL', 'Anmeldung eines neuen Hauptwohnsitzes oder Nebenwohnsitzes', [], 'none')])
      spans.push(spanFrom(source, region.start, region.end))
    }
    return assessed([preparedRule('k5_02_fee_free_registration_sentence', 'HOLD', 'Anmeldung eines neuen Hauptwohnsitzes oder Nebenwohnsitzes', spans, 'parts')])
  }
  if (evidenceId === 'K5-03') {
    const containers = parsed.elements.filter(element => element.name === 'div' && element.id === 'content')
    const heading = parsed.elements.find(element => element.name === 'h1' && innerText(source, element).includes('Fremdenverkehrsabgabe') && innerText(source, element).includes('Meldepflicht'))
    if (containers.length !== 1 || !heading || heading.start < containers[0].start || heading.start > (containers[0].end ?? heading.start)) {
      return assessed([preparedRule('k5_03_section_absent', 'FAIL', 'div#content', [], 'none')])
    }
    const root = containers[0]
    const nationalClaim = value => /ortstaxe/i.test(value) && NATIONAL_TAX.test(value.toLowerCase()) && !sentenceNegated(value)
    const electronic = elementOuterByText(source, parsed.elements, value => STATEMENT.electronic.test(visibleClause(value)) && !sentenceNegated(value), root)
    const hours = elementOuterByText(source, parsed.elements, value => STATEMENT.hours24.test(visibleClause(value)) && !sentenceNegated(value), root)
    const departure = elementOuterByText(source, parsed.elements, value => STATEMENT.departure.test(visibleClause(value)) && !sentenceNegated(value), root)
    const local = elementOuterByText(source, parsed.elements, value => STATEMENT.vienna.test(visibleClause(value)) && !PLACE_EXTENSION.test(visibleClause(value)) && !sentenceNegated(value) && !nationalClaim(value), root)
    const national = parsed.elements.some(element => element.name === 'p' && element.start > root.start && element.start < (root.end ?? 0) && nationalClaim(innerText(source, element)))
    return assessed([
      preparedRule('k5_03_guest_register_duty', electronic ? 'HOLD' : 'FAIL', 'div#content', electronic ? [electronic] : [], electronic ? 'single' : 'none'),
      preparedRule('k5_03_registration_24_hours', hours ? 'HOLD' : 'FAIL', 'div#content', hours ? [hours] : [], hours ? 'single' : 'none'),
      preparedRule('k5_03_departure', departure ? 'HOLD' : 'FAIL', 'div#content', departure ? [departure] : [], departure ? 'single' : 'none'),
      preparedRule(national ? 'k5_03_ortstaxe_national_scope' : 'k5_03_ortstaxe_sentence', local && !national ? 'HOLD' : 'FAIL', 'div#content', local && !national ? [local] : [], local && !national ? 'single' : 'none'),
    ])
  }
  if (evidenceId === 'K6-01') {
    const entry = h2ById(parsed.elements, 'header-einreise-sktv4d')
    const next = h2ById(parsed.elements, 'header-aufenthalt-xquymn')
    if (entry.length !== 1 || next.length !== 1 || next[0].start <= entry[0].start) {
      return assessed([preparedRule('k6_01_section_absent', 'FAIL', 'header-einreise-sktv4d', [], 'none')])
    }
    const paragraphs = parsed.elements.filter(element => element.name === 'p' && element.start > entry[0].start && element.start < next[0].start && !inside(parsed.elements, parsed.elements.indexOf(element), new Set(['script', 'style', 'nav', 'title'])))
    const minors = paragraphs.filter(element => /Minderjährige \(bis 18 Jahre\)/.test(innerText(source, element)))
    const denied = element => /nicht empfohlen|gesetzlich verpflichtet|gesetzliche Pflicht/.test(innerText(source, element))
    const affirmed = element => STATEMENT.consent.test(visibleClause(innerText(source, element))) && STATEMENT.copies.test(visibleClause(innerText(source, element))) && !/einverständniserklärung[^.]{0,80}pflicht/.test(visibleClause(innerText(source, element))) && !denied(element)
    if (minors.some(affirmed) && minors.some(denied)) return assessed([preparedRule('k6_01_minor_section_conflict', 'FAIL', 'header-einreise-sktv4d', [], 'none')])
    const minor = minors.length === 1 ? minors[0] : null
    const minorIndex = minor ? paragraphs.indexOf(minor) : -1
    const previous = minorIndex > 0 ? paragraphs[minorIndex - 1] : null
    if (minor && denied(minor)) return assessed([preparedRule('k6_01_consent_negated_or_wrong_topic', 'FAIL', 'header-einreise-sktv4d', [], 'none')])
    if (!minor || !affirmed(minor) || !previous || !/Reisedokument/.test(innerText(source, previous))) return assessed([preparedRule('k6_01_section_absent', 'FAIL', 'header-einreise-sktv4d', [], 'none')])
    return assessed([preparedRule('k6_01_minor_consent_passage', 'HOLD', 'header-einreise-sktv4d', [spanFrom(source, previous.start, previous.end), spanFrom(source, minor.start, minor.end)], 'parts')])
  }
  if (evidenceId === 'K6-02') {
    const annexes = parsed.elements.filter(element => element.name === 'div' && element.id === 'anx_VII')
    const titled = annexes.filter(element => !inside(parsed.elements, parsed.elements.indexOf(element), new Set(['script', 'style'])) && parsed.elements.some(child => child.name === 'p' && child.classes.includes('title-annex-1') && child.start > element.start && child.start < (element.end ?? child.start) && /ANNEX VII/.test(innerText(source, child))))
    const points = number => {
      if (titled.length !== 1) return []
      const root = titled[0]
      return parsed.elements.filter((element, index) => element.name === 'p' && element.classes.includes('norm') && element.start > root.start && element.start < (root.end ?? element.start) && !inside(parsed.elements, index, new Set(['script', 'style'])) && new RegExp(`^6\\.${number}(?!\\d|[A-Za-z])`).test(innerText(source, element)))
    }
    const one = points('1')
    const two = points('2')
    const three = points('3')
    const pointText = element => innerText(source, element).toLowerCase()
    const dutyNegated = value => /does not apply|shall not|is not required|not be checked|not checked/.test(value)
    const protection = three.length === 1 && STATEMENT.point63.test(pointText(three[0])) && !dutyNegated(pointText(three[0]))
    const annexOk = one.length === 1 && two.length === 1 && three.length === 1
      && STATEMENT.point61.test(pointText(one[0])) && !dutyNegated(pointText(one[0]))
      && STATEMENT.point62.test(pointText(two[0])) && !dutyNegated(pointText(two[0]))
      && protection
    const annexRule = preparedRule('k6_02_annex_vii_points_6_1_to_6_3', annexOk ? 'HOLD' : 'FAIL', 'Annex VII', annexOk ? [spanFrom(source, one[0].start, one[0].end), spanFrom(source, two[0].start, two[0].end), spanFrom(source, three[0].start, three[0].end)] : [], annexOk ? 'parts' : 'none')
    const articleFound = plainSections(text, 'Article 32', ' Article 33')
    if (articleFound.limited) return limitRule()
    const articles = articleFound.sections.filter(chunk => {
      const sentences = splitSentences(chunk)
      const tokens = ['internal borders', 'reintroduced', 'apply']
      const affirmed = sentences.filter(item => tokens.every(token => hasToken(item, token)) && !sentenceNegated(item))
      const negated = sentences.filter(item => tokens.every(token => hasToken(item, token)) && sentenceNegated(item))
      return affirmed.length === 1 && negated.length === 0
    })
    if (articles.length > 1) return assessed([preparedRule('k6_02_section_ambiguous', 'FAIL', 'Annex VII', [], 'none')])
    const sentence = articles[0] ? splitSentences(articles[0]).find(item => ['internal borders', 'reintroduced', 'apply'].every(token => hasToken(item, token)) && !sentenceNegated(item)) : ''
    const at = sentence ? source.indexOf(sentence) : -1
    const articleSpan = at >= 0 && source.indexOf(sentence, at + 1) < 0 ? spanFrom(source, byteIndex(source, at), byteIndex(source, at + sentence.length)) : null
    return assessed([
      annexRule,
      preparedRule('k6_02_article_32_internal_borders', articleSpan ? 'HOLD' : 'FAIL', 'Article 32', articleSpan ? [articleSpan] : [], articleSpan ? 'single' : 'none'),
    ])
  }
  return assessed([preparedRule('evidence_not_in_passage_contract', 'FAIL', null, [], 'none')])
}
