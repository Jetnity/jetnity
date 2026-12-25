import type { ReactNode } from 'react'

import { ORGANISIEREN_FELDGRUPPE_KLASSE } from '@/lib/trips/organize-premium-experience-6'

export default function OrganisierenFeldgruppe({
  titel,
  children,
}: {
  titel: string
  children: ReactNode
}) {
  return (
    <fieldset className={ORGANISIEREN_FELDGRUPPE_KLASSE}>
      <legend className="float-left mb-2 w-full pt-2 text-sm font-semibold text-foreground">{titel}</legend>
      <div className="clear-both min-w-0">{children}</div>
    </fieldset>
  )
}
