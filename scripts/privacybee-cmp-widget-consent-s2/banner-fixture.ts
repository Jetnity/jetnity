// Isolated frame tests only. The consent API is supplied separately by each case.
// release.browser.test.ts covers the actual bootstrap and script lifecycle.
import { runInNewContext } from 'node:vm'
import type { Page, Route } from 'playwright'
import { CMP_LICENSE_HOST } from '@/lib/privacy/privacybee-cmp/vertrag'

export const testOrigin = 'https://' + CMP_LICENSE_HOST

function readyBanner() {
  return {
    booted: 1, scripts: 1, bannerAllowed: true, releaseAllowed: true, killDenied: false,
    loaded: 1, ready: 1,
  }
}

export function installTestBanner(t: { after: (fn: () => void) => void }) {
  const banner = { ...readyBanner(), current: () => 1 }
  for (const [key, value] of Object.entries({ location: { hostname: CMP_LICENSE_HOST }, __jetnityCmp: banner })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { value, configurable: true })
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  return banner
}

// The licensed origin exists only inside Playwright. Never forward to that host.
async function localResponse(route: Route, local: string) {
  const url = new URL(route.request().url())
  if (url.origin !== testOrigin || !/^http:\/\/127\.0\.0\.1:\d+$/.test(local)) return route.abort()
  const response = await route.fetch({ url: local + url.pathname + url.search, maxRedirects: 0 })
  return route.fulfill({ response })
}

export async function prepareTestBanner(page: Page, local: string) {
  await page.context().route(testOrigin + '/**', route => localResponse(route, local))
  await page.addInitScript(banner => {
    if (window === window.top) Object.defineProperty(window, '__jetnityCmp', { value: Object.freeze({ ...banner, current() { return 1 } }) })
  }, readyBanner())
}

// Run the same bootstrap that the boundary emits, with controllable DOM events.
export function runTestBootstrap(source: string, api: unknown) {
  const win = Object.assign(new EventTarget(), { PrivacyBee: api })
  const scripts: { onload(): void; onerror(): void }[] = []
  const doc = Object.assign(new EventTarget(), {
    querySelector: () => null,
    createElement: () => ({ setAttribute() {} }),
    head: { appendChild: (script: typeof scripts[number]) => scripts.push(script) },
  })
  Reflect.deleteProperty(globalThis, '__jetnityCmp')
  const location = { hostname: CMP_LICENSE_HOST }
  Object.assign(globalThis, { window: win, document: doc, location })
  const storage = new Map<string, string>()
  Object.assign(win, { localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  } })
  runInNewContext(source, { window: win, document: doc, location, Event })
  Object.assign(globalThis, { __jetnityCmp: Reflect.get(win, '__jetnityCmp') })
  return {
    win, scripts,
    ready: () => doc.dispatchEvent(new Event('privacybee:ready')),
    changed: () => doc.dispatchEvent(new CustomEvent('privacybee:consent-changed', {
      detail: { explicitConsent: true, consents: (win.PrivacyBee as { getAllConsents(): unknown }).getAllConsents() },
    })),
  }
}
