import { createClient } from '@supabase/supabase-js'

export async function requireAdminApi(options) {
  const proof = globalThis.__refundJournalRouteProof
  proof.guards.push(options)
  if (proof.input.gateStatus) return { ok: false, response: new Response(JSON.stringify({ message: 'Synthetic denial' }), { status: proof.input.gateStatus }) }
  return { ok: true, grant: 'role', user: { id: '11111111-1111-4111-8111-111111111111' } }
}

export async function createRouteHandlerClient() {
  const proof = globalThis.__refundJournalRouteProof
  proof.clients += 1
  return createClient('https://refund-journal.invalid', 'synthetic-public-key', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: async (input, init) => {
      const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
      if (url.origin !== 'https://refund-journal.invalid') throw new Error('Unexpected fixture transport')
      if (url.pathname === '/rest/v1/profiles') {
        proof.statusReads = (proof.statusReads ?? 0) + 1
        if (proof.input.accountStatus === 'failed') {
          return new Response(JSON.stringify({ message: 'Synthetic status lookup failure' }), {
            status: 500, headers: { 'Content-Type': 'application/json' },
          })
        }
        const status = proof.input.accountStatus ?? 'active'
        const wantsObject = String(init?.headers?.Accept ?? init?.headers?.accept ?? '').includes('vnd.pgrst.object')
        return new Response(JSON.stringify(wantsObject ? { status } : [{ status }]), {
          status: 200, headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url.pathname !== '/rest/v1/refunds' || init?.method !== 'GET') {
        throw new Error('Unexpected fixture transport')
      }
      proof.calls.push({ url: url.href, method: init.method, signal: Boolean(init.signal) })
      if (proof.input.transportFailure) throw new Error('Synthetic connection interruption')
      return new Response(JSON.stringify(proof.input.responseBody ?? proof.input.rows ?? []), {
        status: proof.input.dbStatus ?? 200, headers: { 'Content-Type': 'application/json' },
      })
    } },
  })
}
