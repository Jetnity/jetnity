import 'server-only'

import { providerOpsUngepruefteUsagePolicy, type ProviderOpsUsagePolicy } from '@/lib/provider-ops/usage-policy'
import type { TransferErgebnis, TransferSuche } from './vertrag'

type TransferPort = {
  readonly status: 'PREPARED_DISABLED'
  readonly usagePolicy: Readonly<ProviderOpsUsagePolicy>
  readonly suchen: (anfrage: TransferSuche) => Promise<TransferErgebnis>
}

// P0 hat keinen Transport und keinen Umschalter. Auch eine gültige Suche
// endet vor jedem Zugriff auf Suchdaten, Konfiguration oder Nutzerzustand.
export const intuiPort: TransferPort = Object.freeze({
  status: 'PREPARED_DISABLED',
  usagePolicy: Object.freeze(providerOpsUngepruefteUsagePolicy()),
  async suchen(): Promise<TransferErgebnis> {
    return { status: 'unavailable', grund: 'PREPARED_DISABLED', options: [] }
  },
})
