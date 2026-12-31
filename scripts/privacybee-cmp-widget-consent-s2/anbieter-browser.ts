import { join } from 'node:path'
import type { Plugin } from 'esbuild'

export const isolierteAnbieter: Plugin = {
  name: 'isolierte-anbieter',
  setup(build) {
    build.onResolve({ filter: /^@\/lib\/privacy\/widget-consent\/vertrag$/ }, () => ({
      path: join(process.cwd(), 'scripts/privacybee-cmp-widget-consent-s2/anbieter-mock.ts'),
    }))
  },
}
