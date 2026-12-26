// Aussehen der Root-Fehlergrenze (`app/global-error.tsx`).
//
// Sie ersetzt das Root-Layout samt Stylesheets und bringt deshalb ihre wenigen Regeln selbst mit.
// Die Farbwerte sind dieselben wie in `styles/white-mint.css` und `styles/globals.css`;
// `fehlerseite-stil.test.ts` hält sie gleich.

export const FEHLERSEITE_FARBEN = {
  light: { grund: '#f7f8f6', karte: '#ffffff', flaeche: '#f0f2ef', tinte: '#1a2421', leise: '#56625d', rand: '#e2e6e1', kontur: '#7c8883', haupt: 'rgb(21 58 51)', hauptTinte: 'rgb(255 255 255)' },
  dark: { grund: '#111514', karte: '#1a1f1d', flaeche: '#232927', tinte: '#f1f4f2', leise: '#b3bcb7', rand: '#343d3a', kontur: '#84918b', haupt: 'rgb(172 231 205)', hauptTinte: 'rgb(15 32 27)' },
} as const

const werte = (farben: Record<string, string>) => Object.entries(farben).map(([name, wert]) => `--${name}:${wert}`).join(';')

export const FEHLERSEITE_STIL = `
:root{color-scheme:light;${werte(FEHLERSEITE_FARBEN.light)}}
html[data-workspace-theme="dark"]{color-scheme:dark;${werte(FEHLERSEITE_FARBEN.dark)}}
*{box-sizing:border-box}
body{margin:0;min-height:100dvh;background:var(--grund);color:var(--tinte);font:0.9375rem/1.6 system-ui,ui-sans-serif,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:42rem;margin:0 auto;padding:3rem 1rem}
.karte{border:1px solid var(--rand);border-radius:1.75rem;background:var(--karte);padding:1.5rem;text-align:center}
h1{margin:0;font-size:clamp(1.75rem,1.2rem + 2.4vw,2.75rem);line-height:1.08;letter-spacing:-0.035em;text-wrap:balance}
p{margin:.75rem auto 0;max-width:28rem;color:var(--leise)}
pre{margin:1.25rem 0 0;max-height:12rem;overflow:auto;border-radius:.875rem;background:var(--flaeche);padding:1rem;font-size:.75rem;text-align:left;white-space:pre-wrap}
.wege{display:flex;flex-wrap:wrap;justify-content:center;gap:.75rem;margin-top:2rem}
.weg{display:inline-flex;flex:1 1 12rem;max-width:20rem;min-height:2.75rem;align-items:center;justify-content:center;border:1px solid var(--kontur);border-radius:999px;background:var(--karte);color:var(--tinte);padding:0 1.25rem;font-family:inherit;font-size:.875rem;font-weight:600;line-height:1.4;text-decoration:none;cursor:pointer}
.weg:hover{background:var(--flaeche)}
.haupt{border-color:transparent;background:var(--haupt);color:var(--hauptTinte)}
.haupt:hover{background:var(--haupt);opacity:.9}
.hilfe{margin-top:2rem;font-size:.8125rem;line-height:1.45;overflow-wrap:anywhere}
.hilfe a{color:var(--tinte);font-weight:600;text-underline-offset:2px}
:focus-visible{outline:2px solid var(--tinte);outline-offset:2px}
@media(min-width:40rem){main{padding-block:5rem}.karte{padding:2.5rem}}
`
