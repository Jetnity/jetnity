#!/usr/bin/env bash
# Aus der Repository-Wurzel, ohne DB- oder Providerkonfiguration.
set -euo pipefail
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx \
  --test --test-concurrency=2 \
  lib/abo/*.test.ts lib/abo/stripe/*.test.ts lib/abo/stripe/{integration,persistenz}/*.test.ts \
  lib/auth/admin-{access,aal,aal2-alignment,aal-wiring}.test.ts \
  lib/admin/{admin-seite-berechtigung,admin-kontostatus-verdrahtung,kontostatus-schutz,ladezustand,navigation}.test.ts \
  lib/account/navigation.test.ts lib/auth/oeffentliche-navigation.test.ts lib/trips/create-entry.test.ts \
  lib/layout/{mobile-accessibility-1,footer-official-logo-white-1,official-jetnity-logo-1}.test.ts \
  lib/privacy/privacybee-cmp/{freigabe,praeferenzen,abo,oberflaeche}.test.ts \
  lib/legal/{privacybee-integration,ap6a-gate0-legal-foundation-inventory}.test.ts
