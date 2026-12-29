'use client'

import { subscribeBannerSignals, widgetCmpApi } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { readCmpApi } from '@/lib/privacy/privacybee-cmp/schnappschuss'
import { activityWidgetErlaubt } from './widget-datenschutz'

// Read on mount and on every signal. No previous observation or stored decision
// substitutes for a current affirmative API read, including on first visit.
export function readActivityWidgetFreigabe(): boolean {
  try {
    return activityWidgetErlaubt({ read: readCmpApi(widgetCmpApi()), cmpErforderlich: true })
  } catch {
    return false
  }
}

export const serverActivityWidgetFreigabe = () => false
export const subscribeActivityWidgetFreigabe = subscribeBannerSignals
