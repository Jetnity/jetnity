// The string the root layout emits. Kill denial is baked from the server env.
// It is a boolean, not the raw environment value.

import { readCmpApi } from './schnappschuss'
import { VENDOR_SCRIPT_EXECUTION_AUTHORIZED } from '@/lib/privacy/widget-consent/vertrag'
import { browserHostIstLizenziert } from '@/lib/legal/privacybee-vertrag'
import { killSwitchDeniesCmp } from '@/lib/privacy/privacybee-cmp/freigabe'
import {
  CMP_CATEGORIES,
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

// Only a monotonic invalidation counter crosses documents. It cannot convey
// a choice. A superseded document must bootstrap PrivacyBee from scratch.
const tabGuard = `
var key="jetnity:cmp:revision:1",revision=null,stale=false,channel;
function readRevision(){
  var raw=window.localStorage.getItem(key);
  if(raw===null)return 0;
  var n=Number(raw);
  if(!Number.isSafeInteger(n)||n<1||String(n)!==raw)throw Error();
  return n;
}
function invalidate(){
  if(stale)return;
  stale=true;
  document.dispatchEvent(new Event("jetnity:cmp-invalidated"));
}
root.current=function(){
  if(stale||revision===null)return null;
  try{if(readRevision()===revision)return revision;}catch(e){}
  invalidate();
  return null;
};
try{
  window.addEventListener("storage",function(e){
    if(e.key===key||e.key===null)invalidate();
  });
  window.addEventListener("pagehide",invalidate);
  window.addEventListener("freeze",invalidate,true);
  if(readRevision()===0)window.localStorage.setItem(key,"1");
  revision=readRevision();
  if(!revision)stale=true;
}catch(e){stale=true;}
try{
  channel=new window.BroadcastChannel(key);
  channel.onmessage=invalidate;
  channel.onmessageerror=invalidate;
}catch(e){}
function changed(event){
  root.changed=1;
  try{
    var detail=event.detail;
    root.change=detail?{explicit:detail.explicitConsent,values:detail.consents&&Object.assign({},detail.consents)}:{};
    if(detail&&detail.explicitConsent===false&&root.ready!==1)return; // restored state
    var old=readRevision();
    if(old!==revision)invalidate();
    var next=old+1;
    if(!Number.isSafeInteger(next))throw Error();
    window.localStorage.setItem(key,String(next));
    if(readRevision()!==next)throw Error();
    revision=next;
  }catch(e){
    invalidate();
    try{window.localStorage.removeItem(key);}catch(ignored){}
  }
  try{if(channel)channel.postMessage(null);}catch(e){invalidate();}
}
`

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
document.addEventListener("privacybee:consent-changed",function(e){if(root.scripts===1)changed(e)});
root.listeners=1;
root.order="listeners-before-optional";
root.optionalAttempt="blocked";
if(typeof window.__jetnityOptionalStart==="function"){try{window.__jetnityOptionalStart();}catch(e){root.optionalError=1;}}
if(${bannerLiteral}!==true)return;
if(${killLiteral}===true)return;
var host=String(location.hostname||"").toLowerCase();
if(host!==${JSON.stringify(CMP_LICENSE_HOST)})return;
${tabGuard}
var url=${JSON.stringify(CMP_BANNER_SRC)};
if(document.querySelector('script[data-jetnity-cmp="banner"],script[src="'+url+'"]'))return;
var script=document.createElement("script");
script.src=url;
script.async=false;
script.setAttribute("data-website-id",${JSON.stringify(CMP_WEBSITE_ID)});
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
  current?: () => number | null
  change?: { explicit: unknown; values: Record<string, unknown> } | null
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

export function cmpRevision(): number | null {
  try {
    const revision = (globalThis as { __jetnityCmp?: BannerState }).__jetnityCmp?.current?.()
    return typeof revision === 'number' && Number.isSafeInteger(revision) && revision > 0 ? revision : null
  } catch {
    return null
  }
}

/** Both releases and a healthy banner are prerequisites. Each consumer still
 * validates the current explicit consent against its own purpose policy. */
export function consentApi(): unknown {
  try {
    if (!CMP_BANNER_RELEASE_AUTHORIZED || !CMP_RELEASE_AUTHORIZED) return undefined
    if (typeof window === 'undefined' || !bannerReady()) return undefined
    if (!bakedProductionGateAllows(readBakedProductionGate())) return undefined
    if (cmpRevision() === null) return undefined
    const api = window.PrivacyBee
    const change = (globalThis as { __jetnityCmp?: BannerState }).__jetnityCmp?.change
    // A payload can veto an inconsistent read, never authorize a request.
    if (change) {
      const read = readCmpApi(api)
      if (typeof change.explicit !== 'boolean' || !change.values || read.status !== 'explicit'
        || Object.keys(change.values).length !== CMP_CATEGORIES.length
        || CMP_CATEGORIES.some(key => read.consents[key] !== change.values[key])) return undefined
    }
    return api
  } catch {
    return undefined
  }
}

// The independent flight, map and weather checks never grant widget execution.
export function providerCmpApi(): unknown {
  return VENDOR_SCRIPT_EXECUTION_AUTHORIZED ? consentApi() : undefined
}

export const widgetCmpApi = providerCmpApi
export const flightCmpApi = consentApi

export function subscribeBannerSignals(check: () => void): () => void {
  const signals = ['privacybee:ready', 'privacybee:consent-changed', 'jetnity:cmp-script', 'jetnity:cmp-invalidated']
  for (const signal of signals) document.addEventListener(signal, check)
  document.addEventListener('visibilitychange', check)
  window.addEventListener('focus', check)
  window.addEventListener('pageshow', check)
  const navigation = (window as Window & { navigation?: EventTarget }).navigation
  navigation?.addEventListener('navigate', check)
  window.addEventListener('popstate', check)
  window.addEventListener('hashchange', check)
  return () => {
    for (const signal of signals) document.removeEventListener(signal, check)
    document.removeEventListener('visibilitychange', check)
    window.removeEventListener('focus', check)
    window.removeEventListener('pageshow', check)
    navigation?.removeEventListener('navigate', check)
    window.removeEventListener('popstate', check)
    window.removeEventListener('hashchange', check)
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
