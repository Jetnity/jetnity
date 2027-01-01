// Synthetischer Ersatz für Auth und PostgREST, nur im Speicher und nur auf
// Loopback. Alle Konten sind erfunden. Er prüft keine Datenbankregeln: Was hier
// abgelehnt wird, hat die Anwendung selbst abgelehnt.
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'

const FIRST = ['Mira', 'Alex', 'Lina', 'Noah', 'Elif', 'Jonas', 'Sara', 'Luca', 'Ines', 'Tom']
const LAST = ['Keller', 'Berger', 'Beispiel', 'Sommer', 'Frei', 'Huber', 'Winter', 'Roth', 'Vogt', 'Lang']
export const id = (n) => `${String(n).padStart(8, '0')}-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`

export const ACTORS = { owner: id(1), admin: id(2), operator: id(3), moderator: id(4), user: id(5) }
export const TARGETS = { user: id(10), moderator: id(11), peerAdmin: id(12), otherOwner: id(13), banned: id(14), unknownRole: id(15), longText: id(16) }

function profile(n, change = {}) {
  const name = `${FIRST[n % 10]} ${LAST[Math.floor(n / 3) % 10]}`
  return {
    user_id: id(n),
    email: `konto${n}@example.test`,
    display_name: name,
    role: 'user',
    status: 'active',
    created_at: new Date(Date.UTC(2026, 9, 1, 12, 0) - n * 60_000).toISOString(),
    last_seen_at: n % 3 === 0 ? null : '2026-12-20T09:30:00Z',
    ...change,
  }
}

export function freshRows() {
  const special = {
    1: { role: 'owner', display_name: 'Synthetischer Inhaber' },
    2: { role: 'admin', display_name: 'Synthetische Administration' },
    3: { role: 'operator', display_name: 'Synthetischer Betrieb' },
    4: { role: 'moderator', display_name: 'Synthetische Moderation' },
    5: { display_name: 'Synthetisches Konto' },
    10: { display_name: 'Ada Beispiel' },
    11: { role: 'moderator', display_name: 'Ben Beispiel' },
    12: { role: 'admin', display_name: 'Cem Beispiel' },
    13: { role: 'owner', display_name: 'Dora Beispiel' },
    14: { status: 'banned', display_name: 'Emil Beispiel' },
    15: { role: 'superadmin', display_name: 'Fina Beispiel' },
    16: { display_name: 'Eine ausgesprochen lange Anzeige für die Layoutprüfung', email: 'eine-sehr-lange-synthetische-adresse-fuer-die-layoutpruefung@example.test', status: 'pending' },
  }
  return Array.from({ length: 45 }, (_, index) => profile(index + 1, special[index + 1]))
}

export function createSyntheticSupabase() {
  const state = {
    rows: freshRows(),
    overview: 'measured',
    profileReadFails: false,
    directoryFails: false,
    writeAnswer: 'normal',
    beforeWrite: null,
    writeRequests: 0,
    mutations: 0,
    unexpected: [],
  }
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

  function session(role, aal = 'aal2') {
    const userId = ACTORS[role]
    const now = Math.floor(Date.now() / 1000)
    const user = userRecord(userId)
    const accessToken = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: userId, aal, amr: [{ method: 'password', timestamp: now }], session_id: randomUUID(), exp: now + 7200, iat: now, role: 'authenticated' })}.synthetisch`
    const value = { access_token: accessToken, refresh_token: 'synthetisch', token_type: 'bearer', expires_in: 7200, expires_at: now + 7200, user }
    return `base64-${encode(value)}`
  }

  function userRecord(userId) {
    const row = state.rows.find((item) => item.user_id === userId)
    return {
      id: userId, aud: 'authenticated', role: 'authenticated', is_anonymous: false, email: row?.email ?? 'ohne@example.test',
      app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z',
      factors: [{ id: id(900), factor_type: 'totp', status: 'verified', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }],
    }
  }

  const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'or', 'columns'])
  function select(params) {
    let rows = state.rows.filter((row) =>
      [...params].every(([key, value]) => RESERVED.has(key) || (value.startsWith('eq.') && String(row[key]) === value.slice(3))))
    const needle = params.get('or') ? /ilike\.["%*\\]*([^"%*\\,)]+)/.exec(params.get('or'))?.[1]?.toLowerCase() : null
    if (needle) rows = rows.filter((row) => `${row.display_name} ${row.email}`.toLowerCase().includes(needle))
    return rows
  }

  function overview(name) {
    if (state.overview === 'failed') return [500, { code: 'XX000', message: 'Synthetischer Lesefehler' }]
    if (state.overview === 'denied') return [200, []]
    const zero = state.overview === 'zero'
    const missing = state.overview === 'null-field'
    if (name === 'admin_reisen_kennzahlen') return [200, [{ reisen_gesamt: 9, reisen_30d: missing ? null : zero ? 0 : 3, konten_mit_reise_30d: zero ? 0 : 2 }]]
    if (name === 'admin_reisen_zeitreihe') {
      return [200, Array.from({ length: 14 }, (_, index) => ({ tag: `2026-12-${String(index + 10).padStart(2, '0')}`, anzahl: zero ? 0 : index === 3 ? 2 : index === 11 ? 1 : 0 }))]
    }
    return [200, Array.from({ length: 22 }, (_, index) => ({ table_name: `tabelle_${index}`, rls_enabled: true, policy_count: 2 }))]
  }

  async function handle(request, response) {
    const url = new URL(request.url, 'http://127.0.0.1')
    const send = (status, body, headers = {}) => {
      response.writeHead(status, { 'content-type': 'application/json', ...headers })
      response.end(body === null ? '' : JSON.stringify(body))
    }
    let raw = ''
    for await (const chunk of request) raw += chunk

    if (url.pathname === '/auth/v1/user') {
      const claims = /^Bearer [^.]+\.([^.]+)\./.exec(request.headers.authorization ?? '')?.[1]
      const sub = claims ? JSON.parse(Buffer.from(claims, 'base64url').toString()).sub : null
      return sub ? send(200, userRecord(sub)) : send(401, { code: 401, msg: 'keine Sitzung' })
    }
    if (url.pathname.startsWith('/rest/v1/rpc/')) {
      const name = url.pathname.slice('/rest/v1/rpc/'.length)
      if (['admin_reisen_kennzahlen', 'admin_reisen_zeitreihe', 'admin_security_overview'].includes(name)) return send(...overview(name))
      return send(404, { code: 'PGRST202', message: `Funktion ${name} fehlt` })
    }
    if (url.pathname === '/rest/v1/profiles') {
      const params = url.searchParams
      if (request.method === 'PATCH') {
        state.writeRequests += 1
        state.beforeWrite?.()
        const patch = JSON.parse(raw)
        if (state.writeAnswer === 'refused') return send(403, { code: '42501', message: 'Synthetische Ablehnung' })
        const rows = select(params)
        for (const row of rows) { Object.assign(row, patch); state.mutations += 1 }
        if (state.writeAnswer === 'lost') return request.socket.destroy()
        return send(200, rows.map(({ user_id, role, status }) => ({ user_id, role, status })))
      }
      const directory = params.has('order')
      if (directory ? state.directoryFails : state.profileReadFails && params.get('select') !== 'role' && params.get('select') !== 'status') {
        return send(500, { code: 'XX000', message: 'Synthetischer Lesefehler' })
      }
      const rows = select(params)
      const from = Number(params.get('offset') ?? 0)
      const page = rows.slice(from, from + Number(params.get('limit') ?? rows.length))
      return send(200, page, { 'content-range': `${page.length ? `${from}-${from + page.length - 1}` : '*'}/${rows.length}` })
    }
    if (url.pathname.startsWith('/rest/v1/')) return send(200, [], { 'content-range': '*/0' })
    state.unexpected.push(`${request.method} ${url.pathname}`)
    return send(404, { message: 'nicht nachgebildet' })
  }

  const server = createServer((request, response) => {
    handle(request, response).catch((error) => {
      state.unexpected.push(String(error))
      if (!response.headersSent) response.writeHead(500)
      response.end()
    })
  })
  return { server, state, session }
}
