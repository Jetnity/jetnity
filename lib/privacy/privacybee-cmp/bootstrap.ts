// The string the root layout emits. Kill denial is baked from the server env.
// It is a boolean, not the raw environment value.

import { browserHostIstLizenziert } from '@/lib/legal/privacybee-vertrag'
import { killSwitchDeniesCmp } from '@/lib/privacy/privacybee-cmp/freigabe'
import { readCmpApi } from '@/lib/privacy/privacybee-cmp/schnappschuss'
import {
  CMP_BANNER_RELEASE_AUTHORIZED,
  CMP_BANNER_SRC,
  CMP_LICENSE_HOST,
  CMP_RELEASE_AUTHORIZED,
  CMP_WEBSITE_ID,
} from '@/lib/privacy/privacybee-cmp/vertrag'

type Releases = { bannerRelease: boolean; providerRelease: boolean; killDenied: boolean }

// The original isolated S2 contract fixtures exercise a combined release.
// Production always supplies both decisions separately.
export type BootstrapInput = Releases | { release: boolean; killDenied: boolean }

export function buildBootstrapSource(input: BootstrapInput): string {
  if ('release' in input) {
    return bootstrap({ bannerRelease: input.release, providerRelease: input.release, killDenied: input.killDenied })
  }
  return bootstrap(input)
}

function bootstrap(input: Releases): string {
  const bannerLiteral = input.bannerRelease === true ? 'true' : 'false'
  const releaseLiteral = input.providerRelease === true ? 'true' : 'false'
  const killLiteral = input.killDenied === true ? 'true' : 'false'
  return `(function(){
var root=window.__jetnityCmp||(window.__jetnityCmp={});
if(root.booted)return;
root.booted=1;
root.phase="denied";
Object.defineProperties(root,{
  releaseAllowed:{value:${releaseLiteral}},
  bannerAllowed:{value:${bannerLiteral}},
  killDenied:{value:${killLiteral}}
});
document.addEventListener("privacybee:ready",function(){if(root.scripts===1)root.ready=1});
document.addEventListener("privacybee:consent-changed",function(){root.changed=1});
root.listeners=1;
root.order="listeners-before-optional";
root.optionalAttempt="blocked";
if(typeof window.__jetnityOptionalStart==="function"){try{window.__jetnityOptionalStart();}catch(e){root.optionalError=1;}}
if(${bannerLiteral}!==true)return;
if(${killLiteral}===true)return;
var host=String(location.hostname||"").toLowerCase();
if(host!==${JSON.stringify(CMP_LICENSE_HOST)})return;
var url=${JSON.stringify(CMP_BANNER_SRC)};
if(document.querySelector('script[data-jetnity-cmp="banner"],script[src="'+url+'"]'))return;
var script=document.createElement("script");
script.src=url;
script.async=false;
script.setAttribute("website-id",${JSON.stringify(CMP_WEBSITE_ID)});
script.setAttribute("data-jetnity-cmp","banner");
function notify(){document.dispatchEvent(new Event("jetnity:cmp-script"))}
script.onload=function(){root.loaded=1;notify()};
script.onerror=function(){root.failed=1;notify()};
root.scripts=1;
(document.head||document.documentElement).appendChild(script);
})();`
}

export type BakedProductionGate = {
  readonly releaseAllowed: boolean
  readonly killDenied: boolean
}

/** Reads the booleans the bootstrap already baked. Missing or malformed input fails closed. */
export function readBakedProductionGate(): BakedProductionGate | null {
  const host = typeof globalThis === 'undefined' ? undefined : globalThis
  const root = host && (host as { __jetnityCmp?: unknown }).__jetnityCmp
  if (!root || typeof root !== 'object') return null
  const record = root as { releaseAllowed?: unknown; killDenied?: unknown }
  if (typeof record.releaseAllowed !== 'boolean' || typeof record.killDenied !== 'boolean') return null
  return { releaseAllowed: record.releaseAllowed, killDenied: record.killDenied }
}

export function bakedProductionGateAllows(gate: BakedProductionGate | null): boolean {
  return gate !== null && gate.releaseAllowed === true && gate.killDenied === false
}

type BannerState = {
  booted?: unknown
  scripts?: unknown
  bannerAllowed?: unknown
  killDenied?: unknown
  loaded?: unknown
  ready?: unknown
  failed?: unknown
}

/** Loading the script alone is insufficient. Only the official ready signal enables API reads. */
export function bannerReady(): boolean {
  try {
    const root = (globalThis as { __jetnityCmp?: BannerState }).__jetnityCmp
    return root?.booted === 1 && root.scripts === 1
      && root.bannerAllowed === true && root.killDenied === false
      && root.loaded === 1 && root.ready === 1 && root.failed === undefined
      && typeof location !== 'undefined' && browserHostIstLizenziert(location.hostname)
  } catch {
    return false
  }
}

/** Both releases and a healthy banner are prerequisites. Each consumer still
 * validates the current explicit consent against its own purpose policy. */
export function providerCmpApi(): unknown {
  try {
    if (typeof window === 'undefined' || !bannerReady()) return undefined
    if (!bakedProductionGateAllows(readBakedProductionGate())) return undefined
    return window.PrivacyBee
  } catch {
    return undefined
  }
}

// Manual frames unsubscribe on withdrawal. A reactive widget can stay mounted
// in its blocked state. Keep that subscription from replaying the old search on
// a later CMP signal. A new activity submission must pass the live gate again.
let retiredNotification = false

export function widgetCmpApi(): unknown {
  return retiredNotification ? undefined : providerCmpApi()
}

function fullConsent(): boolean {
  try {
    const read = readCmpApi(providerCmpApi())
    return read.status === 'explicit' && read.optionalSatisfied
  } catch {
    return false
  }
}

export function subscribeBannerSignals(notify: () => void): () => void {
  let allowed = fullConsent()
  let retired = false
  const check = () => {
    const now = fullConsent()
    if (allowed && !now) retired = true
    allowed = now
    // Only suppress automatic widget reads during this synchronous notification.
    // Preferences, explicit searches and the policy-specific facade stay independent.
    const previous = retiredNotification
    retiredNotification = previous || retired
    try { notify() } finally { retiredNotification = previous }
  }
  const restart = (event: Event) => {
    if (!retired || !event.isTrusted || !(event.target instanceof HTMLFormElement)) return
    if (!event.target.closest('[data-organisieren-suche="aktivitaeten"]') || !fullConsent()) return
    retired = false
    check()
  }
  document.addEventListener('submit', restart, true)
  const signals = ['privacybee:ready', 'privacybee:consent-changed', 'jetnity:cmp-script']
  for (const signal of signals) document.addEventListener(signal, check)
  window.addEventListener('focus', check)
  window.addEventListener('pageshow', check)
  return () => {
    document.removeEventListener('submit', restart, true)
    for (const signal of signals) document.removeEventListener(signal, check)
    window.removeEventListener('focus', check)
    window.removeEventListener('pageshow', check)
  }
}

export function productionBootstrapSource(
  killSwitch: string | null | undefined = process.env.PRIVACYBEE_KILL_SWITCH,
): string {
  return bootstrap({
    bannerRelease: CMP_BANNER_RELEASE_AUTHORIZED,
    providerRelease: CMP_RELEASE_AUTHORIZED,
    killDenied: killSwitchDeniesCmp(killSwitch),
  })
}
