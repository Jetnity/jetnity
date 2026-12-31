import { zweckErfuellt } from '@/lib/privacy/privacybee-cmp/dienste'
import type { CmpRead } from '@/lib/privacy/privacybee-cmp/schnappschuss'

export type ActivityWidgetProvider = 'viator' | 'getyourguide'

/** Activity rollout, not a consent grant or a provider purpose classification. */
export function activityWidgetErlaubt(read: CmpRead): boolean {
  return zweckErfuellt('viator', read) && zweckErfuellt('integrationAnalyzer', read)
}
