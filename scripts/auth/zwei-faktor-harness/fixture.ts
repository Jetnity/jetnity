// Synthetischer Auth-Client für lib/auth/zwei-faktor-ablauf-browser.test.ts.
// Kein Produktcode importiert diese Datei. Kein Netz, keine Cookies.

export type ZweiFaktorBoot = {
  seite: 'login' | 'reset' | 'karte' | 'admin' | 'callback'
  faktor: boolean
  angemeldet?: boolean
  challengeFehler?: boolean
  signOutFehler?: number
  /** So oft scheitert das Lesen der Faktoren. */
  faktorenFehler?: number
}

export type ZweiFaktorStand = {
  aufrufe: string[]
  angemeldet: boolean
  aal: 'aal1' | 'aal2'
  faktor: boolean
}

declare global {
  interface Window {
    __zweiFaktorBoot: ZweiFaktorBoot
    __zweiFaktor: ZweiFaktorStand
  }
}

const boot = window.__zweiFaktorBoot
const stand: ZweiFaktorStand = {
  aufrufe: [], angemeldet: boot.angemeldet ?? boot.seite !== 'login', aal: 'aal1', faktor: boot.faktor,
}
window.__zweiFaktor = stand
let signOutFehler = boot.signOutFehler ?? 0
let faktorenFehler = boot.faktorenFehler ?? 0

const ruf = (name: string) => { stand.aufrufe.push(name) }

export const supabase = {
  auth: {
    async signInWithPassword() { ruf('signIn'); stand.angemeldet = true; stand.aal = 'aal1'; return { error: null } },
    async initialize() { return { error: null } },
    async getSession() { return { data: { session: stand.angemeldet ? {} : null }, error: null } },
    async signOut({ scope }: { scope: string }) {
      ruf(`signOut:${scope}`)
      if (signOutFehler > 0) { signOutFehler -= 1; return { error: { message: 'network' } } }
      stand.angemeldet = false
      return { error: null }
    },
    async refreshSession() { ruf('refresh'); return { data: {}, error: null } },
    // Wie GoTrue: Mit bestätigtem Faktor verlangt ein neues Passwort AAL2.
    async updateUser() {
      ruf(`updateUser:${stand.aal}`)
      return stand.faktor && stand.aal !== 'aal2'
        ? { error: { code: 'insufficient_aal', message: 'AAL2 session is required' } }
        : { error: null }
    },
    mfa: {
      async listFactors() {
        if (faktorenFehler > 0) { faktorenFehler -= 1; return { data: null, error: { message: 'fetch failed' } } }
        return { data: { all: stand.faktor ? [{ id: 'f1', factor_type: 'totp', status: 'verified', created_at: '2026-12-01T00:00:00Z' }] : [] }, error: null }
      },
      async getAuthenticatorAssuranceLevel() {
        return { data: { currentLevel: stand.aal, nextLevel: stand.faktor ? 'aal2' : 'aal1' }, error: null }
      },
      async challenge() {
        ruf('challenge')
        return boot.challengeFehler ? { data: null, error: new Error('fetch failed') } : { data: { id: 'c1' }, error: null }
      },
      async verify({ code }: { code: string }) {
        ruf('verify')
        if (code === '000000') return { error: { message: 'Invalid TOTP code entered', status: 422 } }
        stand.aal = 'aal2'
        return { error: null }
      },
    },
  },
}

/** Ersetzt die Server Action der Admin-Seite. AAL2 prüft sie echt auf dem Server. */
export async function bestaetigeAdminAal2Action(ziel: string) { ruf(`bestaetigt:${stand.aal}:${ziel}`); return {} }

export const createBrowserClient = () => supabase
// Wie in Next bleibt der Router über alle Renderings derselbe.
const router = { replace: (ziel: string) => ruf(`replace:${ziel}`) }
export const useRouter = () => router
