'use client'

import { subscribeBannerSignals, widgetCmpApi } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { readCmpApi } from '@/lib/privacy/privacybee-cmp/schnappschuss'
import { activityWidgetErlaubt } from './widget-datenschutz'

// Read on mount and on every signal. No previous observation or stored decision
// substitutes for a current affirmative API read, including on first visit.
function liveConsent(): boolean {
  try {
    return activityWidgetErlaubt({ read: readCmpApi(widgetCmpApi()), cmpErforderlich: true })
  } catch {
    return false
  }
}

// A route can restore the same trip and stage even after the form unmounts.
// Remember only withdrawn entries in this document. A trusted new submission
// owns a separate lifetime, even when its destination is identical.
const retiredEntries = new Set<string>()
type Status = 'waiting' | 'active' | 'retired'

export function activityWidgetSearch(entry?: string, submitted = false) {
  const fresh = submitted && liveConsent()
  let status: Status = fresh ? 'active' : 'waiting'

  function read(): Status {
    if (status === 'retired' || (!fresh && entry && retiredEntries.has(entry))) return 'retired'
    if (liveConsent()) status = 'active'
    else if (status === 'active') {
      status = 'retired'
      if (entry) retiredEntries.add(entry)
    }
    return status
  }

  function subscribe(notify: () => void) {
    return subscribeBannerSignals(() => {
      // Record loss synchronously, even if React batches withdrawal and regrant.
      read()
      notify()
    })
  }

  return { read, subscribe }
}

export const serverActivityWidgetFreigabe = (): Status => 'waiting'
