/**
 * TW9-FLAKE-F1-R1: Korrekturframes nur im Test-Bundle markieren.
 * Die vier requestAnimationFrame-Stellen in rueckkehrSichtHalten werden
 * umschlossen. Produktcode auf der Platte bleibt unverändert.
 */
import { readFileSync } from 'node:fs'
import type { Plugin } from 'esbuild'

export const TW9_KORREKTUR_STELLEN = 4
export const TW9_KORREKTUR_MARKE = '__tw9Korrektur'

const HELFER = `function __tw9KorrekturFrame(cb) {
  if (typeof cb !== 'function') return cb;
  const markiert = function (zeit) { return cb(zeit); };
  markiert.${TW9_KORREKTUR_MARKE} = true;
  return markiert;
}
if (typeof window !== 'undefined') {
  window.__tw9KorrekturInstrumentierung = { stellen: ${TW9_KORREKTUR_STELLEN}, marke: ${JSON.stringify(TW9_KORREKTUR_MARKE)} };
}
`

function findeKoerper(quelle: string, startMarke: string) {
  const start = quelle.indexOf(startMarke)
  if (start < 0) throw new Error(`Messfehler: ${startMarke} fehlt in TripWorkspace.tsx`)
  const pfeil = quelle.indexOf('=>', start)
  if (pfeil < 0) throw new Error('Messfehler: rueckkehrSichtHalten ohne Funktionskörper')
  const auf = quelle.indexOf('{', pfeil)
  if (auf < 0) throw new Error('Messfehler: rueckkehrSichtHalten ohne öffnende Klammer')
  let tiefe = 0
  let i = auf
  let inStr: string | null = null
  let escape = false
  while (i < quelle.length) {
    const z = quelle[i]!
    const n = quelle[i + 1]
    if (inStr) {
      if (escape) escape = false
      else if (z === '\\') escape = true
      else if (z === inStr) inStr = null
      i += 1
      continue
    }
    if (z === '"' || z === "'" || z === '`') {
      inStr = z
      i += 1
      continue
    }
    if (z === '/' && n === '/') {
      const ende = quelle.indexOf('\n', i)
      i = ende < 0 ? quelle.length : ende + 1
      continue
    }
    if (z === '/' && n === '*') {
      const ende = quelle.indexOf('*/', i + 2)
      i = ende < 0 ? quelle.length : ende + 2
      continue
    }
    if (z === '{') tiefe += 1
    if (z === '}') {
      tiefe -= 1
      if (tiefe === 0) return { auf, zu: i }
    }
    i += 1
  }
  throw new Error('Messfehler: rueckkehrSichtHalten ohne schliessende Klammer')
}

function schliessendeKlammer(quelle: string, auf: number) {
  let tiefe = 0
  let i = auf
  let inStr: string | null = null
  let escape = false
  while (i < quelle.length) {
    const z = quelle[i]!
    if (inStr) {
      if (escape) escape = false
      else if (z === '\\') escape = true
      else if (z === inStr) inStr = null
      i += 1
      continue
    }
    if (z === '"' || z === "'" || z === '`') {
      inStr = z
      i += 1
      continue
    }
    if (z === '(') tiefe += 1
    if (z === ')') {
      tiefe -= 1
      if (tiefe === 0) return i
    }
    i += 1
  }
  throw new Error('Messfehler: requestAnimationFrame ohne schliessende Klammer')
}

export function instrumentiereRueckkehrQuelle(quelle: string) {
  const { auf, zu } = findeKoerper(quelle, 'const rueckkehrSichtHalten =')
  const kopf = quelle.slice(0, auf + 1)
  let koerper = quelle.slice(auf + 1, zu)
  const fuss = quelle.slice(zu)
  const nadel = 'window.requestAnimationFrame('
  let stellen = 0
  let suche = 0
  while (true) {
    const treffer = koerper.indexOf(nadel, suche)
    if (treffer < 0) break
    const argAuf = treffer + nadel.length - 1
    const argZu = schliessendeKlammer(koerper, argAuf)
    koerper = koerper.slice(0, treffer)
      + 'window.requestAnimationFrame(__tw9KorrekturFrame('
      + koerper.slice(argAuf + 1, argZu)
      + '))'
      + koerper.slice(argZu + 1)
    stellen += 1
    suche = treffer + 'window.requestAnimationFrame(__tw9KorrekturFrame('.length
  }
  if (stellen !== TW9_KORREKTUR_STELLEN) {
    throw new Error(`Messfehler: rueckkehrSichtHalten hat ${stellen} Frame-Stellen, erwartet ${TW9_KORREKTUR_STELLEN}`)
  }
  return HELFER + kopf + koerper + fuss
}

export function tw9KorrekturInstrumentierung(): Plugin {
  return {
    name: 'tw9-rueckkehr-korrektur-instrumentierung',
    setup(build) {
      build.onLoad({ filter: /components[/\\]trips[/\\]TripWorkspace\.tsx$/ }, (args) => {
        const roh = readFileSync(args.path, 'utf8')
        return { contents: instrumentiereRueckkehrQuelle(roh), loader: 'tsx' }
      })
    },
  }
}

export function rueckkehrMessInitSkript(optionen: {
  reiseJson: string
  key: string
  scrollendZurueckhalten?: boolean
  korrekturCancelUnterbinden?: boolean
  fremdframeInjizieren?: boolean
  gegenprobe?: boolean
}) {
  const zurueckhalten = optionen.scrollendZurueckhalten ? 'true' : 'false'
  const cancelUnterbinden = optionen.korrekturCancelUnterbinden ? 'true' : 'false'
  const fremd = optionen.fremdframeInjizieren ? 'true' : 'false'
  const gegenprobe = optionen.gegenprobe ? 'true' : 'false'
  return `(() => {
    const reise = ${optionen.reiseJson};
    const key = ${JSON.stringify(optionen.key)};
    const zurueckhalten = ${zurueckhalten};
    const korrekturCancelUnterbinden = ${cancelUnterbinden};
    const fremdframeInjizieren = ${fremd};
    const gegenprobe = ${gegenprobe};
    localStorage.setItem(key, JSON.stringify(reise));
    localStorage.setItem('jetnity:workspace-theme:v1', 'dark');
    const stand = {
      scrollAdd: 0, scrollRemove: 0, scrollendAdd: 0, scrollendRemove: 0,
      wheelAdd: 0, wheelRemove: 0, touchAdd: 0, touchRemove: 0,
      pointerAdd: 0, pointerRemove: 0, keyAdd: 0, keyRemove: 0,
      holdRaf: [],
      korrekturErfasst: 0,
      holdRafRoh: [],
      pending: {},
      beimStart: null,
      beimEnde: null
    };
    window.__rueckkehrStand = stand;
    const instrumentierungPruefen = () => {
      const info = window.__tw9KorrekturInstrumentierung;
      if (!info || info.stellen !== ${TW9_KORREKTUR_STELLEN} || info.marke !== ${JSON.stringify(TW9_KORREKTUR_MARKE)}) {
        throw new Error('Messfehler: Rückkehrkorrektur-Instrumentierung fehlt oder ist ungültig');
      }
    };
    const istKorrekturFrame = (cb) => Boolean(cb && cb.${TW9_KORREKTUR_MARKE} === true);
    const origRaf = window.requestAnimationFrame.bind(window);
    const origCancel = window.cancelAnimationFrame.bind(window);
    const snapshot = () => ({
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      holdRaf: stand.holdRaf.length,
      holdRafRoh: stand.holdRafRoh.length,
      korrekturErfasst: stand.korrekturErfasst,
      pending: stand.holdRafRoh.map((id) => ({ id, ...(stand.pending[id] || { art: 'unbekannt' }) })),
      y: window.scrollY
    });
    const unabhaengig = function schritt() {
      const aktiv = document.activeElement;
      if (aktiv instanceof HTMLElement) window.requestAnimationFrame(schritt);
    };
    window.requestAnimationFrame = (cb) => {
      instrumentierungPruefen();
      const halten = Boolean(document.querySelector('[data-rueckkehr-sicht-halten]'));
      const korrektur = istKorrekturFrame(cb);
      if (korrektur) stand.korrekturErfasst += 1;
      const id = origRaf((t) => {
        stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
        stand.holdRafRoh = stand.holdRafRoh.filter((wert) => wert !== id);
        delete stand.pending[id];
        cb(t);
      });
      if (halten) {
        stand.holdRafRoh.push(id);
        stand.pending[id] = { art: korrektur ? 'korrektur' : 'fremd' };
        if (korrektur) stand.holdRaf.push(id);
      }
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      const pending = stand.pending[id];
      if (korrekturCancelUnterbinden && pending && pending.art === 'korrektur') return;
      stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
      stand.holdRafRoh = stand.holdRafRoh.filter((wert) => wert !== id);
      delete stand.pending[id];
      return origCancel(id);
    };
    if (gegenprobe) {
      const origSet = Element.prototype.setAttribute;
      const origRemoveAttr = Element.prototype.removeAttribute;
      Element.prototype.setAttribute = function(name, value) {
        const ergebnis = origSet.call(this, name, value);
        if (name === 'data-rueckkehr-sicht-halten' && !stand.beimStart) {
          queueMicrotask(() => {
            if (stand.beimStart) return;
            if (fremdframeInjizieren) window.requestAnimationFrame(unabhaengig);
            stand.beimStart = snapshot();
          });
        }
        return ergebnis;
      };
      Element.prototype.removeAttribute = function(name) {
        const vorher = name === 'data-rueckkehr-sicht-halten' && this.hasAttribute(name);
        const ergebnis = origRemoveAttr.call(this, name);
        if (vorher && stand.beimStart && !stand.beimEnde) stand.beimEnde = snapshot();
        return ergebnis;
      };
    }
    const origAdd = window.addEventListener.bind(window);
    const origRemove = window.removeEventListener.bind(window);
    const zaehlen = (type, delta) => {
      const plus = delta > 0;
      if (type === 'scroll') stand[plus ? 'scrollAdd' : 'scrollRemove'] += 1;
      if (type === 'scrollend') stand[plus ? 'scrollendAdd' : 'scrollendRemove'] += 1;
      if (type === 'wheel') stand[plus ? 'wheelAdd' : 'wheelRemove'] += 1;
      if (type === 'touchstart') stand[plus ? 'touchAdd' : 'touchRemove'] += 1;
      if (type === 'pointerdown') stand[plus ? 'pointerAdd' : 'pointerRemove'] += 1;
      if (type === 'keydown') stand[plus ? 'keyAdd' : 'keyRemove'] += 1;
    };
    window.addEventListener = (type, listener, options) => {
      zaehlen(type, 1);
      if (zurueckhalten && type === 'scrollend') return;
      return origAdd(type, listener, options);
    };
    window.removeEventListener = (type, listener, options) => {
      zaehlen(type, -1);
      return origRemove(type, listener, options);
    };
  })();`
}
