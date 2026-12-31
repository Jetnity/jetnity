// Eigener Node-Testprozess je Testdatei. Keine Änderung der Produktfreigabe.
import { mock } from 'node:test'
import * as vertrag from './anbieter-mock'

mock.module(new URL('../../lib/privacy/widget-consent/vertrag.ts', import.meta.url).href, {
  namedExports: { ...vertrag },
})
