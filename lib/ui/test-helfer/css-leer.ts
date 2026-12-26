import { createRequire } from 'node:module'

/** CSS-Importe verarbeitet sonst Next. Als erstes importieren, damit Komponenten mit eigenem CSS unter node:test laden. */
createRequire(import.meta.url).extensions['.css'] = () => {}
