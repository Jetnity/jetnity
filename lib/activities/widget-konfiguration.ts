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

type Status = 'waiting' | 'active' | 'retired'
type Searches = {
  generation: number
  entries: Map<string, number>
  stop?: () => void
}

const documents = new WeakMap<Document, Searches>()

// One observer for all active searches, independent of React subscriptions.
// A loss ends the entire generation, including entries currently off screen.
function withdraw(searches: Searches) {
  if (!searches.stop) return
  searches.generation++
  searches.stop()
  searches.stop = undefined
}

function watch(searches: Searches) {
  searches.stop ??= subscribeBannerSignals(() => {
    if (!liveConsent()) withdraw(searches)
  })
}

export function activityWidgetSearch(entry: string, submitted = false) {
  let generation: number | undefined

  function read(): Status {
    if (typeof document === 'undefined') return 'waiting'
    let searches = documents.get(document)
    if (!searches) {
      searches = { generation: 0, entries: new Map() }
      documents.set(document, searches)
    }

    const allowed = liveConsent()
    if (!allowed) withdraw(searches)
    // Only a trusted submission with current consent may start a new lifetime.
    // Never replace the generation of the original, automatically restored entry.
    generation ??= submitted && allowed ? searches.generation : searches.entries.get(entry)
    if (generation !== undefined && generation !== searches.generation) return 'retired'
    if (!allowed) return 'waiting'
    generation = searches.generation
    if (!searches.entries.has(entry)) searches.entries.set(entry, generation)
    watch(searches)
    return 'active'
  }

  // Bind the submission now, before React can batch a withdrawal and regrant.
  const nativeOnly = submitted && read() === 'retired'

  function subscribe(notify: () => void) {
    return subscribeBannerSignals(() => {
      read()
      notify()
    })
  }

  return { read, subscribe, nativeOnly }
}

export const serverActivityWidgetFreigabe = (): Status => 'waiting'
