// lib/supabase/server.ts
import 'server-only'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import type { Database } from '@/types/supabase'
import { serverClientLifetime } from '@/lib/readiness/official-truth-accepted-store-trip-integration-1/lifetime-server'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

/** Read-only view of the URL already captured for the session factories. */
export function getServerSupabaseUrl(): string | undefined {
  return SUPABASE_URL
}

/** Next 14: Store. Next 15/16: Promise<Store>. `Awaited` hält beide Linien. */
type CookieStore = Awaited<ReturnType<typeof cookies>>

function assertEnvAnon() {
  if (!SUPABASE_URL || !SUPABASE_ANON) {
    throw new Error('[supabase] NEXT_PUBLIC_SUPABASE_URL oder NEXT_PUBLIC_SUPABASE_ANON_KEY fehlt')
  }
}

/** Read-only Cookies-Adapter (RSC) – erfüllt neues API (get/getAll/set/remove) */
function rscCookiesAdapter(store: CookieStore) {
  return {
    get(name: string) {
      return store.get(name)?.value
    },
    getAll() {
      return store.getAll().map((c) => ({ name: c.name, value: c.value }))
    },
    set(_name: string, _value: string, _options: CookieOptions) {
      /* no-op in RSC */
    },
    remove(_name: string, _options: CookieOptions) {
      /* no-op in RSC */
    },
    // @supabase/ssr 0.6.x prefers getAll/setAll. RSC cannot write cookies;
    // the Proxy handles refresh. Keep RSC read-only.
    setAll(_cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
      /* no-op in RSC */
    },
  }
}

/** Mutierbarer Cookies-Adapter (Route Handler / Server Actions) */
function mutableCookiesAdapter(store: CookieStore) {
  return {
    get(name: string) {
      return store.get(name)?.value
    },
    getAll() {
      return store.getAll().map((c) => ({ name: c.name, value: c.value }))
    },
    set(name: string, value: string, options: CookieOptions) {
      store.set({ name, value, ...options })
    },
    remove(name: string, options: CookieOptions) {
      // Expire the exact cookie scope/chunk provided by @supabase/ssr.
      // Deleting by name alone can leave domain/path scoped auth cookies alive.
      try {
        store.set({ name, value: '', ...options, maxAge: 0 })
      } catch {
        store.delete(name)
      }
    },
    // Server Actions / Route Handlers must persist *all* rotated and removed
    // auth-token chunks; the legacy set/remove-only shape loses that contract.
    setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
      for (const { name, value, options } of cookiesToSet) {
        store.set({ name, value, ...options })
      }
    },
  }
}

/** Für Server Components (RSC) – Cookies read-only */
export async function createServerComponentClient<Db = Database>(signal?: AbortSignal): Promise<SupabaseClient<Db>> {
  // The no-argument identity/cookie/options path is unchanged. The bounded path
  // owns actual initialization too; fetch abort alone does not settle Auth.
  const lifetime = signal ? serverClientLifetime(signal) : null
  if (lifetime) {
    lifetime.assertCurrent()
    const boundedStore = await cookies()
    lifetime.assertCurrent()
    assertEnvAnon()
    const observation = lifetime.observeAuthConstruction()
    let boundedClient: SupabaseClient<Db>
    try {
      boundedClient = createServerClient<Db>(SUPABASE_URL!, SUPABASE_ANON!, {
        cookies: rscCookiesAdapter(boundedStore),
        global: {
          fetch: (input: RequestInfo | URL, init?: RequestInit) => lifetime.fetch(input, init),
        },
        auth: { debug: observation.debug },
      }) as unknown as SupabaseClient<Db>
    } finally { observation.constructionComplete() }
    await lifetime.run(() => boundedClient.auth.initialize())
    lifetime.assertCurrent()
    return boundedClient
  }
  const store = await cookies()
  assertEnvAnon()
  const client = createServerClient<Db>(SUPABASE_URL!, SUPABASE_ANON!, {
    cookies: rscCookiesAdapter(store),
  }) as unknown as SupabaseClient<Db>
  return client
}

/** Für Route Handlers (/app/api/*) – Cookies mutierbar */
export async function createRouteHandlerClient<Db = Database>(): Promise<SupabaseClient<Db>> {
  const store = await cookies()
  assertEnvAnon()
  const client = createServerClient<Db>(SUPABASE_URL!, SUPABASE_ANON!, {
    cookies: mutableCookiesAdapter(store),
  }) as unknown as SupabaseClient<Db>
  return client
}

/** Für Server Actions – identisch zum Route Handler */
export async function createServerActionClient<Db = Database>(): Promise<SupabaseClient<Db>> {
  const store = await cookies()
  assertEnvAnon()
  const client = createServerClient<Db>(SUPABASE_URL!, SUPABASE_ANON!, {
    cookies: mutableCookiesAdapter(store),
  }) as unknown as SupabaseClient<Db>
  return client
}

/* Hier standen bis Phase 1.2b drei ungenutzte Helfer, die als Vorlage
   gefaehrlich gewesen waeren:

   - `createAdminClient` erzeugte einen Client mit dem Service-Role-Key und
     haengte ihm den mutierbaren Cookie-Adapter an. Ein Client mit vollen
     Rechten darf keine Auth-Cookies der Besucherin lesen oder schreiben; er
     gehoert ohne Sitzungsverwaltung aufgebaut.
   - `getSessionServer`/`getUserServer` lasen die Identitaet aus
     `auth.getSession()`. Auf dem Server prueft das die Signatur des Tokens
     nicht nach, der Inhalt stammt aus dem Cookie. Wer serverseitig
     entscheidet, muss `auth.getUser()` verwenden.

   lib/modell/kontingent.ts besitzt einen cookie-losen, nicht exportierten
   Service-Role-Zugang fuer die zwei Kontingent-RPCs; Begruendung in
   DECISIONS.md ADR-0052 (Nachtrag). lib/auth/wiederherstellung-dienst.ts
   besitzt einen eigenen, ebenso cookie-losen fuer die 2FA-Wiederherstellung.
   Der standardmaessig geschlossene
   AcceptedStoreDatabase-Pfad besitzt zusaetzlich einen getrennt erfassten,
   cookie-losen Service-Client fuer genau Prepare, Snapshot, Confirm und
   Cleanup. Reserve und Finalize verwenden dort weiterhin den authentifizierten
   eigenen Benutzer; der Service-Client uebernimmt keine Benutzeridentitaet. */

/* ───────────── Kompatibilitätsschicht ─────────────
   Viele Dateien importieren `createServerClient` direkt.
   Der Alias bleibt die async RSC-Factory – keine synchrone Hintertür.
   Für API-Routen nutze in Zukunft bitte `createRouteHandlerClient`.
*/
export { createServerComponentClient as createServerClient }
