// lib/trips/attention.test.ts
//
// TW-4 Attention darf keine Hard Truth erfinden und keine Evaluation
// als clean oder unavailable umdeuten.

import { describe, test } from 'node:test'
import assert from 'node:assert/strict'

import { visaModeLesen, type OfficialEvaluation } from '@/lib/readiness/official'
import type { SafetyEvaluation } from '@/lib/safety/domain'
import { leereSafetyEvidence } from '@/lib/safety/evidence'
import type { SeasonalEvaluation } from '@/lib/seasonal/domain'
import { leereSeasonalEvidence } from '@/lib/seasonal/evidence'
import { readinessReisekontext } from '@/lib/readiness/kontext'
import { credentialOptionsAus } from '@/lib/readiness/traveller-kontext'
import { itineraryDirekt, itineraryEinTransit, TEST_FLUGHAFEN_REFS } from '@/lib/route/fixtures'
import { flughafenPunkt } from '@/lib/route/referenz'
import { attentionAbleiten } from '@/lib/trips/attention'
import { reiseschritteAbleiten } from '@/lib/trips/reiseschritte'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import { OFFICIAL_REQUIREMENT_TYPES, type OfficialRequirementType, type Trip, type TripItem, type TripTraveller } from '@/types/trips'

const JETZT = '2026-08-21T00:00:00.000Z'

function punkt(teil: Partial<TripItem> & Pick<TripItem, 'id' | 'kind' | 'title'>): TripItem {
  return {
    dayId: 'day-1',
    stageId: 'stage-1',
    note: null,
    position: 1,
    startsOn: null,
    startsAt: null,
    endsOn: null,
    endsAt: null,
    priceAmount: null,
    priceCurrency: null,
    provider: null,
    externalRef: null,
    bookingUrl: null,
    bookingStatus: 'unconfirmed',
    bookingSource: null,
    bookingConfirmedAt: null,
    mobilityMode: null,
    originPlaceId: null,
    destinationPlaceId: null,
    originName: null,
    destinationName: null,
    connectionRef: null,
    mobilityChanges: null,
    mobilityEvidence: null,
    rentalSupplier: null,
    vehicleClass: null,
    transmission: null,
    rentalEvidence: null,
    ...teil,
  }
}

function reisender(teil: Partial<TripTraveller> & Pick<TripTraveller, 'id' | 'clientRef'>): TripTraveller {
  return {
    label: null,
    residenceCountryCode: null,
    citizenships: [],
    documents: [],
    createdAt: JETZT,
    updatedAt: JETZT,
    ...teil,
  }
}

function reise(teil: Partial<Trip> = {}): Trip {
  return {
    id: 'trip-1',
    clientRef: 'trip-1',
    title: 'Bali',
    origin: 'Zürich',
    originPlaceId: 'geonames:2657896',
    startDate: '2026-09-12',
    endDate: '2026-09-16',
    travellers: 2,
    currency: 'CHF',
    budgetAmount: 3500,
    status: 'draft',
    pace: 'calm',
    interests: ['beach'],
    travelWish: null,
    revision: 1,
    lastMutationId: null,
    stages: [
      {
        id: 'stage-1',
        position: 1,
        name: 'Ubud',
        countryCode: 'ID',
        arrivalDate: '2026-09-12',
        departureDate: '2026-09-16',
        latitude: null,
        longitude: null,
        placeId: null,
      },
    ],
    days: [
      {
        id: 'day-1',
        stageId: 'stage-1',
        dayIndex: 1,
        dayDate: '2026-09-12',
        title: null,
        items: [],
      },
    ],
    ohneTag: [],
    createdAt: JETZT,
    updatedAt: JETZT,
    ...teil,
  }
}

function safetyLeer(): SafetyEvaluation {
  return {
    factId: 'safety:checked_empty',
    factKey: 'checked_empty',
    category: 'unknown',
    eventStatus: 'unknown',
    evidenceStatus: 'current',
    freshness: 'current',
    relevance: 'not_affected',
    spatialPrecision: 'unknown',
    presentationClass: 'unknown',
    sourceSeverity: null,
    advisoryClass: null,
    authorityClass: 'unknown',
    affectedRefs: [],
    impact: [],
    reason: 'checked_empty',
    nextAction: 'observe',
    conflict: false,
    seasonalRejected: false,
    evidence: leereSafetyEvidence('fp-safety'),
    contextFingerprint: 'fp-safety',
    eventFingerprint: 'fp-safety',
  }
}

function safetyWarnung(klasse: SafetyEvaluation['presentationClass'], factId: string): SafetyEvaluation {
  return {
    ...safetyLeer(),
    factId,
    factKey: factId,
    presentationClass: klasse,
    relevance: 'affected',
    evidenceStatus: 'current',
    freshness: 'current',
    category: 'flood',
    eventStatus: 'active',
  }
}

function safetyUnavailable(): SafetyEvaluation {
  return {
    ...safetyLeer(),
    factId: 'safety:unavailable',
    factKey: 'unavailable',
    evidenceStatus: 'unavailable',
    freshness: 'provider_unavailable',
    relevance: 'unknown',
  }
}

function seasonalLeer(): SeasonalEvaluation {
  return {
    factId: 'seasonal:checked_empty',
    factKey: 'checked_empty',
    category: 'unknown',
    evidenceClass: 'seasonal_pattern',
    outcome: 'unknown',
    evidenceStatus: 'current',
    freshness: 'current',
    relevance: 'not_applies',
    spatialPrecision: 'unknown',
    presentationClass: 'unknown',
    authorityClass: 'unknown',
    affectedRefs: [],
    impact: [],
    reason: 'checked_empty',
    nextAction: 'observe',
    conflict: false,
    acuteRejected: false,
    evidence: leereSeasonalEvidence(),
    contextFingerprint: 'fp-seasonal',
    factFingerprint: 'fp-seasonal',
  }
}

function seasonalTiming(): SeasonalEvaluation {
  return {
    ...seasonalLeer(),
    factId: 'seasonal:monsoon',
    factKey: 'monsoon',
    category: 'monsoon',
    presentationClass: 'timing_check',
    relevance: 'applies',
    outcome: 'less_favorable',
  }
}

function officialSauberFuer(
  travellerClientRef: string,
  credentialOptionRef: string,
  teil: Partial<OfficialEvaluation> = {},
): OfficialEvaluation {
  const requirementType = teil.requirementType ?? 'visa'
  return {
    travellerClientRef,
    credentialOptionRef,
    destinationCountryCode: teil.destinationCountryCode ?? 'ID',
    transitCountryCode: teil.transitCountryCode ?? null,
    requirementType,
    result: 'not_required',
    status: 'current',
    freshness: 'current',
    officialClass: 'requirement',
    missingFacts: [],
    evidence: {
      provider: 'fixture',
      authority: 'test',
      sourceUrl: null,
      checkedAt: JETZT,
      validFrom: null,
      validUntil: null,
      ruleReference: null,
      contextFingerprint: `fp-official:${travellerClientRef}:${credentialOptionRef}`,
    },
    action: null,
    temporalRule: null,
    ...teil,
    visaMode: visaModeLesen(requirementType, teil.visaMode),
  }
}

function officialSauber(): OfficialEvaluation {
  return officialSauberFuer('traveller:1', 'traveller:1:none')
}

function officialKanonischeRefs(party: readonly TripTraveller[]): string[] {
  return party.flatMap((traveller) => credentialOptionsAus(traveller).map((option) => option.optionRef)).sort()
}

function officialVollstaendigFuer(
  party: readonly TripTraveller[],
  destinationCountryCode = 'ID',
  transitCountryCodes: readonly (string | null)[] = [null],
): OfficialEvaluation[] {
  const evaluations: OfficialEvaluation[] = []
  for (const traveller of party) {
    for (const option of credentialOptionsAus(traveller)) {
      for (const requirementType of OFFICIAL_REQUIREMENT_TYPES) {
        const transits = requirementType === 'transit' ? transitCountryCodes : [null]
        for (const transitCountryCode of transits) {
          evaluations.push(
            officialSauberFuer(option.travellerClientRef, option.optionRef, {
              destinationCountryCode,
              requirementType,
              transitCountryCode,
            }),
          )
        }
      }
    }
  }
  return evaluations
}

function officialVollstaendig(): OfficialEvaluation[] {
  return officialVollstaendigFuer(vollstaendigeParty())
}

function officialMitLage(
  evaluations: OfficialEvaluation[],
  such: {
    travellerClientRef?: string
    requirementType: OfficialRequirementType
    transitCountryCode?: string | null
  },
  lage: Partial<OfficialEvaluation>,
): OfficialEvaluation[] {
  return evaluations.map((eintrag) => {
    if (such.travellerClientRef && eintrag.travellerClientRef !== such.travellerClientRef) return eintrag
    if (eintrag.requirementType !== such.requirementType) return eintrag
    if (such.transitCountryCode !== undefined && (eintrag.transitCountryCode ?? null) !== such.transitCountryCode) {
      return eintrag
    }
    return { ...eintrag, ...lage }
  })
}

function officialUnavailableVollstaendig(): OfficialEvaluation[] {
  return officialVollstaendig().map((eintrag) => ({
    ...eintrag,
    status: 'unavailable',
    freshness: 'provider_unavailable',
    result: 'unknown',
  }))
}

function seasonalInsufficient(): SeasonalEvaluation {
  return {
    ...seasonalLeer(),
    factId: 'seasonal:insufficient',
    factKey: 'insufficient_context',
    evidenceStatus: 'insufficient_context',
    relevance: 'insufficient_context',
  }
}

function vollstaendigeParty(): TripTraveller[] {
  return [
    reisender({
      id: 't1',
      clientRef: 'traveller:1',
      citizenships: [
        { id: 'c1', clientRef: 'cit:1', countryCode: 'CH', createdAt: JETZT, updatedAt: JETZT },
        { id: 'c2', clientRef: 'cit:2', countryCode: 'IT', createdAt: JETZT, updatedAt: JETZT },
      ],
    }),
    reisender({
      id: 't2',
      clientRef: 'traveller:2',
      citizenships: [
        { id: 'c3', clientRef: 'cit:3', countryCode: 'DE', createdAt: JETZT, updatedAt: JETZT },
      ],
    }),
  ]
}

function reiseMitKanonischemTransit(party: readonly TripTraveller[]): Trip {
  const basis = reiseOhneLuecken()
  return reise({
    origin: 'Zürich',
    originPlaceId: 'geonames:2657896',
    travellers: party.length,
    party: [...party],
    stages: [{ ...basis.stages[0]!, name: 'Bangkok', countryCode: 'TH' }],
    days: [
      {
        id: 'day-1',
        stageId: 'stage-1',
        dayIndex: 1,
        dayDate: '2026-09-12',
        title: null,
        items: [
          punkt({
            id: 'stay-1',
            kind: 'stay',
            title: 'Hotel',
            startsOn: '2026-09-12',
            endsOn: '2026-09-16',
          }),
          punkt({
            id: 'flight-1',
            kind: 'flight',
            title: 'ZRH-BKK',
            startsOn: '2026-09-12',
            routeItinerary: itineraryEinTransit('DOH'),
          }),
        ],
      },
    ],
  })
}

function reiseOhneLuecken(): Trip {
  return reise({
    origin: 'Ubud',
    originPlaceId: null,
    party: vollstaendigeParty(),
    days: [
      {
        id: 'day-1',
        stageId: 'stage-1',
        dayIndex: 1,
        dayDate: '2026-09-12',
        title: null,
        items: [
          punkt({
            id: 'stay-1',
            kind: 'stay',
            title: 'Hotel',
            startsOn: '2026-09-12',
            endsOn: '2026-09-16',
          }),
        ],
      },
    ],
  })
}

describe('Attention-Flood: kanonische Punkte bleiben vollständig', () => {
  function floodEingabe() {
    const party = Array.from({ length: 4 }, (_, index) => reisender({
      id: `flood-person-${index}`,
      clientRef: `flood-ref-${index}`,
      citizenships: [{
        id: `flood-cit-${index}`,
        clientRef: `flood-cit-ref-${index}`,
        countryCode: 'CH',
        createdAt: JETZT,
        updatedAt: JETZT,
      }],
    }))
    return {
      reise: reise({ ...reiseOhneLuecken(), travellers: party.length, party }),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendigFuer(party).map((eintrag): OfficialEvaluation => ({
        ...eintrag,
        status: 'unavailable',
        freshness: 'provider_unavailable',
        result: 'unknown',
      })),
    }
  }

  function schritteVon(eingabe: ReturnType<typeof floodEingabe>, attention: ReturnType<typeof attentionAbleiten>) {
    const bericht = tripAuditV1(eingabe.reise, eingabe.reise.ohneTag, { reisendeBearbeitbar: true })
    return reiseschritteAbleiten({ reise: eingabe.reise, bericht, attention, reisendeBearbeitbar: true })
  }

  test('64 Official-Einzelpunkte bleiben einzeln und unverändert; «nicht verfügbar» wird kein Schritt', () => {
    const eingabe = floodEingabe()
    const eingabeVorher = structuredClone(eingabe)
    const attention = attentionAbleiten(eingabe)
    const vorher = structuredClone(attention)
    for (const punkt of attention.punkte) {
      if (punkt.aktion) Object.freeze(punkt.aktion)
      Object.freeze(punkt)
    }
    Object.freeze(attention.punkte)
    Object.freeze(attention.sichtbar)
    Object.freeze(attention.weitere)
    Object.freeze(attention)

    assert.equal(attention.punkte.length, 64)
    assert.equal(attention.sichtbar.length, 3)
    assert.equal(attention.weitere.length, 61)
    assert.equal(attention.punkte.every((punkt) => punkt.signal === 'official.unavailable'), true)
    assert.equal(new Set(attention.punkte.map((punkt) => punkt.id)).size, 64)

    const { schritte, fertig } = schritteVon(eingabe, attention)
    assert.equal(schritte.some((schritt) => attention.punkte.some((punkt) => punkt.id === schritt.id)), false)
    assert.doesNotMatch(JSON.stringify([schritte, fertig]), /verfügbar|Einreisehinweise/)
    assert.deepEqual(attention, vorher)
    assert.deepEqual(eingabe, eingabeVorher)
  })

  test('dieselben 64 Einzelprüfungen sind veraltet genau ein Schritt, ohne eine einzelne Person zu nennen', () => {
    const eingabe = floodEingabe()
    eingabe.officialEvaluations = eingabe.officialEvaluations.map((eintrag): OfficialEvaluation => ({ ...eintrag, status: 'current', freshness: 'stale' }))
    const attention = attentionAbleiten(eingabe)
    const veraltet = attention.punkte.filter((punkt) => punkt.signal === 'official.stale')
    assert.equal(veraltet.length, 64)
    assert.equal(new Set(veraltet.map((punkt) => punkt.aktion?.preparationZiel?.travellerClientRef)).size, 4)

    const treffer = schritteVon(eingabe, attention).schritte.filter((schritt) => schritt.titel === 'Offizielle Anforderungen erneut prüfen')
    assert.equal(treffer.length, 1)
    assert.equal(treffer[0]!.id, veraltet[0]!.id)
    assert.deepEqual(treffer[0]!.haupt, { label: 'Erneut prüfen', ziel: { art: 'oeffnen',
      aktion: { art: 'bereich', bereich: 'uebersicht', preparationZiel: { bereich: 'offizielle-anforderungen' } } } })
  })

  test('Blocker und konkrete Flug-/Unterkunftslücken bleiben vor 64 allgemeinen Hinweisen', () => {
    const eingabe = floodEingabe()
    const attention = attentionAbleiten({
      ...eingabe,
      reise: reise({ travellers: eingabe.reise.travellers, party: eingabe.reise.party }),
      safetyEvaluations: [safetyWarnung('critical_warning', 'flood-blocker')],
    })
    const signale = attention.punkte.map((punkt) => punkt.signal)
    assert.equal(signale[0], 'safety.critical_warning')
    for (const signal of ['coverage.fluege', 'coverage.unterkunft']) {
      assert.ok(signale.indexOf(signal) > 0)
      assert.ok(signale.indexOf(signal) < signale.indexOf('official.unavailable'))
    }
    assert.equal(signale.filter((signal) => signal === 'official.unavailable').length, 64)
    assert.equal(schritteVon(eingabe, attention).schritte[0]!.id, attention.punkte[0]!.id)
  })
})

describe('Attention-Leerstände', () => {
  test('fehlende Safety-/Seasonal-Orchestrierung ist noch_nicht_geprueft, nicht clean und nicht unavailable', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      officialEvaluations: officialVollstaendig(),
      orchestriereSafety: false,
      orchestriereSeasonal: false,
    })
    assert.equal(sicht.leerstand, 'noch_nicht_geprueft')
    assert.equal(sicht.orchestrierung.safety, 'nicht_ausgefuehrt')
    assert.equal(sicht.orchestrierung.seasonal, 'nicht_ausgefuehrt')
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'safety.ungeprueft'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'seasonal.ungeprueft'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.lage === 'warning' || eintrag.lage === 'known_gap'), false)
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
    assert.notEqual(sicht.leerstand, 'pruefung_nicht_verfuegbar')
  })

  test('lokale Safety-/Seasonal-Evaluation im Produktpfad ist angebunden und unavailable, nicht ungeprüft', () => {
    const sicht = attentionAbleiten({
      reise: reise({ party: vollstaendigeParty() }),
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(sicht.orchestrierung.safety, 'angebunden')
    assert.equal(sicht.orchestrierung.seasonal, 'angebunden')
    assert.equal(sicht.punkte.some((eintrag) => eintrag.lage === 'ungeprueft'), false)
    assert.notEqual(sicht.leerstand, 'noch_nicht_geprueft')
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'safety.unavailable'), true)
    assert.equal(
      sicht.leerstand === 'pruefung_nicht_verfuegbar' ||
        sicht.punkte.some((eintrag) => eintrag.signal === 'safety.unavailable'),
      true,
    )
  })

  test('erfolgreiche relevante Prüfungen ohne Signal ergeben nichts_dringend_geprueft', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(sicht.leerstand, 'nichts_dringend_geprueft')
    assert.equal(sicht.punkte.length, 0)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.schwere === 'blockierend' || eintrag.lage === 'warning'), false)
  })

  test('fehlender Ziel- und Datumskontext ist noch_nicht_pruefbar', () => {
    const sicht = attentionAbleiten({
      reise: reise({
        startDate: null,
        endDate: null,
        stages: [{ ...reise().stages[0]!, countryCode: null, arrivalDate: null, departureDate: null }],
        party: [],
      }),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      orchestriereSafety: true,
      orchestriereSeasonal: true,
    })
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
    assert.notEqual(sicht.leerstand, 'pruefung_nicht_verfuegbar')
    assert.equal(sicht.punkte.some((eintrag) => eintrag.lage === 'insufficient_context'), true)
    assert.equal(sicht.leerstand === 'noch_nicht_pruefbar' || sicht.leerstand === null, true)
  })

  test('belegte Unavailability bleibt pruefung_nicht_verfuegbar und nicht ungeprüft', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyUnavailable()],
      seasonalEvaluations: [{ ...seasonalLeer(), evidenceStatus: 'unavailable', freshness: 'provider_unavailable' }],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(sicht.leerstand, 'pruefung_nicht_verfuegbar')
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'safety.unavailable'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'seasonal.unavailable'), true)
    assert.notEqual(sicht.leerstand, 'noch_nicht_geprueft')
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })
})

describe('Coverage und Priorisierung', () => {
  test('teilweise oder offene Flug-/Hotel-Coverage wird nicht als vollständig gelesen', () => {
    const sicht = attentionAbleiten({
      reise: reise({
        days: [
          {
            id: 'day-1',
            stageId: 'stage-1',
            dayIndex: 1,
            dayDate: '2026-09-12',
            title: null,
            items: [punkt({ id: 'stay-1', kind: 'stay', title: 'Nacht 1', startsOn: '2026-09-12', endsOn: '2026-09-13' })],
          },
        ],
      }),
    })
    const fluege = sicht.punkte.find((eintrag) => eintrag.signal === 'coverage.fluege')
    const hotel = sicht.punkte.find((eintrag) => eintrag.signal === 'coverage.unterkunft')
    assert.ok(fluege)
    assert.ok(hotel)
    assert.notEqual(fluege.lage, 'warning')
    assert.equal(hotel.lage === 'known_gap' || hotel.lage === 'unknown', true)
  })

  test('Priorisierung ist deterministisch und Safety-critical steht vor Coverage', () => {
    const erste = attentionAbleiten({
      reise: reise(),
      safetyEvaluations: [safetyWarnung('critical_warning', 'safe-1')],
      seasonalEvaluations: [seasonalTiming()],
    })
    const zweite = attentionAbleiten({
      reise: reise(),
      safetyEvaluations: [safetyWarnung('critical_warning', 'safe-1')],
      seasonalEvaluations: [seasonalTiming()],
    })
    assert.deepEqual(
      erste.punkte.map((eintrag) => eintrag.id),
      zweite.punkte.map((eintrag) => eintrag.id),
    )
    assert.equal(erste.punkte[0]?.signal, 'safety.critical_warning')
    assert.equal(erste.punkte[0]?.schwere, 'blockierend')
  })

  test('sichtbares Limit lässt restliche Punkte progressiv übrig', () => {
    const sicht = attentionAbleiten({
      reise: reise(),
      sichtbarLimit: 2,
    })
    assert.equal(sicht.sichtbar.length, 2)
    assert.equal(sicht.weitere.length, sicht.punkte.length - 2)
    assert.equal(sicht.sichtbar.length + sicht.weitere.length, sicht.punkte.length)
  })

  test('stale, unknown und error bleiben unterscheidbar', () => {
    const sicht = attentionAbleiten({
      reise: reise({
        readinessItems: [
          {
            id: 'r1',
            clientRef: 'prep:1',
            kind: 'preparation',
            userStatus: 'open',
            evidence: 'user',
            countryCode: null,
            tripItemId: null,
            title: 'Adapter',
            contextFingerprint: 'veraltet',
            createdAt: JETZT,
            updatedAt: JETZT,
          },
        ],
      }),
      safetyEvaluations: [{ ...safetyWarnung('important_notice', 'safe-err'), conflict: true, factKey: 'partial_invalid' }],
      seasonalEvaluations: [seasonalLeer()],
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.lage === 'stale'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.lage === 'error'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.lage === 'unknown' || eintrag.signal === 'coverage.fluege'), true)
    assert.equal(sicht.leerstand, null)
  })
})

describe('TW-4 Review-Regression', () => {
  test('Critical Warning erzeugt keinen Clean-Leerstand', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyWarnung('critical_warning', 'safe-crit')],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'safety.critical_warning'), true)
    assert.equal(sicht.leerstand, null)
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })

  test('Coverage-Gap erzeugt keinen Clean-Leerstand', () => {
    const sicht = attentionAbleiten({
      reise: reise({
        party: vollstaendigeParty(),
        days: [
          {
            id: 'day-1',
            stageId: 'stage-1',
            dayIndex: 1,
            dayDate: '2026-09-12',
            title: null,
            items: [punkt({ id: 'stay-1', kind: 'stay', title: 'Nacht 1', startsOn: '2026-09-12', endsOn: '2026-09-13' })],
          },
        ],
      }),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'coverage.unterkunft' || eintrag.signal === 'coverage.fluege'), true)
    assert.equal(sicht.leerstand, null)
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })

  test('Error erzeugt keinen Clean-Leerstand', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [{ ...safetyLeer(), factId: 'safe-err', conflict: true, factKey: 'partial_invalid' }],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.lage === 'error'), true)
    assert.equal(sicht.leerstand, null)
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })

  test('Safety- und Seasonal-stale, unknown und insufficient_context bleiben getrennt', () => {
    const stale = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [{ ...safetyLeer(), factId: 'safe-stale', freshness: 'stale', evidenceStatus: 'current', relevance: 'not_affected' }],
      seasonalEvaluations: [{ ...seasonalLeer(), factId: 'sea-stale', freshness: 'recheck_needed', evidenceStatus: 'current', relevance: 'not_applies' }],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(stale.punkte.filter((eintrag) => eintrag.lage === 'stale').length >= 2, true)
    assert.equal(stale.punkte.some((eintrag) => eintrag.lage === 'unknown'), false)
    assert.equal(stale.punkte.some((eintrag) => eintrag.lage === 'insufficient_context'), false)
    assert.equal(stale.leerstand, null)

    const unknown = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [{ ...safetyLeer(), factId: 'safe-unk', evidenceStatus: 'unknown', relevance: 'unknown', freshness: 'current' }],
      seasonalEvaluations: [{ ...seasonalLeer(), factId: 'sea-unk', evidenceStatus: 'unknown', relevance: 'unknown', freshness: 'current' }],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(unknown.punkte.some((eintrag) => eintrag.signal === 'safety.unknown' && eintrag.lage === 'unknown'), true)
    assert.equal(unknown.punkte.some((eintrag) => eintrag.signal === 'seasonal.unknown' && eintrag.lage === 'unknown'), true)
    assert.equal(unknown.leerstand, null)
    assert.notEqual(unknown.leerstand, 'noch_nicht_pruefbar')
    assert.equal(unknown.punkte.some((eintrag) => eintrag.lage === 'stale'), false)
    assert.equal(unknown.punkte.some((eintrag) => eintrag.lage === 'insufficient_context'), false)

    const unzureichend = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [{ ...safetyLeer(), factId: 'safe-miss', evidenceStatus: 'insufficient_context', relevance: 'insufficient_context' }],
      seasonalEvaluations: [{ ...seasonalLeer(), factId: 'sea-miss', evidenceStatus: 'insufficient_context', relevance: 'insufficient_context' }],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(unzureichend.leerstand, 'noch_nicht_pruefbar')
    assert.equal(unzureichend.punkte.some((eintrag) => eintrag.signal === 'safety.insufficient_context'), true)
    assert.equal(unzureichend.punkte.some((eintrag) => eintrag.signal === 'seasonal.insufficient_context'), true)
    assert.notEqual(unzureichend.leerstand, 'nichts_dringend_geprueft')
  })

  test('Warning plus paralleles insufficient_context bleibt vollständig sichtbar', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [
        safetyWarnung('critical_warning', 'safe-warn'),
        {
          ...safetyLeer(),
          factId: 'safe-miss',
          factKey: 'partial_region',
          evidenceStatus: 'insufficient_context',
          relevance: 'insufficient_context',
          freshness: 'current',
        },
      ],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'safety.critical_warning'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'safety.insufficient_context'), true)
    assert.equal(sicht.leerstand, null)
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })
})

describe('Citizenship, Guest/Account, Side Effects', () => {
  test('mehrere Citizenships erzeugen keinen Default-Pass-Punkt', () => {
    const sicht = attentionAbleiten({
      reise: reise({ party: vollstaendigeParty() }),
      officialEvaluations: [officialSauber()],
    })
    const texte = JSON.stringify(sicht)
    assert.equal(texte.includes('CH'), false)
    assert.equal(texte.includes('IT'), false)
    assert.equal(texte.includes('DE'), false)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'official.insufficient_context'), false)
  })

  test('Guest und Account liefern bei gleichem Graphen dieselbe Attention', () => {
    const graph = reise({ party: vollstaendigeParty() })
    const gast = attentionAbleiten({ reise: graph })
    const konto = attentionAbleiten({ reise: graph })
    assert.deepEqual(gast, konto)
    assert.equal(JSON.stringify(gast).includes('Gerät'), false)
    assert.equal(JSON.stringify(konto).includes('Konto'), false)
  })

  test('Attention erzeugt keine Writes und liest keine lokalisierten Status-Tokens', () => {
    const sicht = attentionAbleiten({ reise: reise() })
    assert.equal(sicht.punkte.every((eintrag) => typeof eintrag.signal === 'string' && !eintrag.signal.includes(' ')), true)
    assert.equal(sicht.orchestrierung.safety, 'angebunden')
  })

  test('0 Aktivitäten werden nicht zum Attention-Punkt', () => {
    const sicht = attentionAbleiten({ reise: reise() })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal.includes('aktivitaeten')), false)
  })
})

describe('TW-4 Completeness und gemischte Degraded States', () => {
  test('Multi-Citizenship ohne Documents nutzt kanonische :none-Refs, nicht cit:*', () => {
    const party = vollstaendigeParty()
    assert.deepEqual(officialKanonischeRefs(party), ['traveller:1:none', 'traveller:2:none'])
    assert.equal(party[0]!.citizenships.length, 2)
    assert.equal(party[1]!.citizenships.length, 1)

    const nurEineNone = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: [officialSauberFuer('traveller:1', 'traveller:1:none')],
    })
    assert.notEqual(nurEineNone.leerstand, 'nichts_dringend_geprueft')
    assert.equal(nurEineNone.punkte.some((eintrag) => eintrag.signal === 'official.ungeprueft'), true)

    const citStattNone = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: [
        officialSauberFuer('traveller:1', 'cit:1'),
        officialSauberFuer('traveller:1', 'cit:2'),
        officialSauberFuer('traveller:2', 'cit:3'),
      ],
    })
    assert.notEqual(citStattNone.leerstand, 'nichts_dringend_geprueft')
    assert.equal(citStattNone.punkte.some((eintrag) => eintrag.signal === 'official.ungeprueft'), true)
    assert.equal(JSON.stringify(citStattNone).includes('cit:1'), false)

    const kanonischVoll = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(kanonischVoll.leerstand, 'nichts_dringend_geprueft')
    assert.equal(kanonischVoll.punkte.length, 0)
  })

  test('nur visa=current macht Official niemals clean', () => {
    const party = [vollstaendigeParty()[0]!]
    const sicht = attentionAbleiten({
      reise: reise({
        ...reiseOhneLuecken(),
        travellers: 1,
        party,
      }),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: [officialSauberFuer('traveller:1', 'traveller:1:none')],
    })
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'official.ungeprueft'), true)
    assert.ok(OFFICIAL_REQUIREMENT_TYPES.length > 1)
  })

  test('genau ein fehlender Requirement-Typ ist official.ungeprueft', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig().filter((eintrag) => eintrag.requirementType !== 'insurance'),
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'official.ungeprueft'), true)
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })

  test('fehlende Transit-Evaluation bei vorhandenem Transitland ist nicht clean', () => {
    const party = [vollstaendigeParty()[0]!]
    const graph = reiseMitKanonischemTransit(party)
    assert.deepEqual(readinessReisekontext(graph).transitCountryCodes, ['QA'])
    assert.equal(readinessReisekontext(graph).destinationCountries.includes('TH'), true)

    const ohneTransit = attentionAbleiten({
      reise: graph,
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendigFuer(party, 'TH', [null]).filter(
        (eintrag) => eintrag.requirementType !== 'transit',
      ),
    })
    assert.equal(ohneTransit.punkte.some((eintrag) => eintrag.signal === 'official.ungeprueft'), true)
    assert.notEqual(ohneTransit.leerstand, 'nichts_dringend_geprueft')

    const mitTransit = attentionAbleiten({
      reise: graph,
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendigFuer(party, 'TH', ['QA']),
    })
    assert.equal(mitTransit.punkte.some((eintrag) => eintrag.signal.startsWith('official.')), false)
    assert.equal(mitTransit.punkte.some((eintrag) => eintrag.signal === 'official.ungeprueft'), false)
  })

  test('current plus unavailable bleibt in beiden Listenreihenfolgen official.unavailable', () => {
    const gemischt = officialMitLage(officialVollstaendig(), { requirementType: 'health' }, {
      status: 'unavailable',
      freshness: 'provider_unavailable',
      result: 'unknown',
    })
    const eingabe = {
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
    }
    const vorwaerts = attentionAbleiten({ ...eingabe, officialEvaluations: gemischt })
    const rueckwaerts = attentionAbleiten({ ...eingabe, officialEvaluations: [...gemischt].reverse() })
    assert.deepEqual(
      vorwaerts.punkte.map((eintrag) => `${eintrag.signal}:${eintrag.lage}`),
      rueckwaerts.punkte.map((eintrag) => `${eintrag.signal}:${eintrag.lage}`),
    )
    assert.equal(vorwaerts.punkte.some((eintrag) => eintrag.signal === 'official.unavailable'), true)
    assert.equal(vorwaerts.punkte.some((eintrag) => eintrag.signal === 'official.ungeprueft'), false)
    assert.equal(vorwaerts.leerstand, 'pruefung_nicht_verfuegbar')
    assert.notEqual(vorwaerts.leerstand, 'nichts_dringend_geprueft')
  })

  test('current plus stale bleibt official.stale und nicht ungeprüft', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialMitLage(officialVollstaendig(), { requirementType: 'passport' }, { freshness: 'stale' }),
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'official.stale' && eintrag.lage === 'stale'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'official.ungeprueft'), false)
    assert.equal(sicht.leerstand, null)
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })

  test('current plus unknown bleibt official.unknown und nicht ungeprüft', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialMitLage(officialVollstaendig(), { requirementType: 'entry_form' }, {
        status: 'unknown',
        result: 'unknown',
      }),
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'official.unknown' && eintrag.lage === 'unknown'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'official.ungeprueft'), false)
    assert.equal(sicht.leerstand, null)
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })

  test('current plus insufficient_context bleibt official.insufficient_context', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialMitLage(officialVollstaendig(), { requirementType: 'vaccination' }, {
        status: 'insufficient_context',
        missingFacts: ['document_type'],
      }),
    })
    assert.equal(
      sicht.punkte.some((eintrag) => eintrag.signal === 'official.insufficient_context' && eintrag.lage === 'insufficient_context'),
      true,
    )
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'official.ungeprueft'), false)
    assert.equal(sicht.leerstand, 'noch_nicht_pruefbar')
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })

  test('vollständige Official-Coverage ist nur clean, wenn Safety/Seasonal/Coverage sauber sind', () => {
    const warnung = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyWarnung('critical_warning', 'safe-clean-block')],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(warnung.punkte.some((eintrag) => eintrag.signal === 'safety.critical_warning'), true)
    assert.equal(warnung.leerstand, null)
    assert.notEqual(warnung.leerstand, 'nichts_dringend_geprueft')

    const luecke = attentionAbleiten({
      reise: reise({
        party: vollstaendigeParty(),
        days: [
          {
            id: 'day-1',
            stageId: 'stage-1',
            dayIndex: 1,
            dayDate: '2026-09-12',
            title: null,
            items: [punkt({ id: 'stay-1', kind: 'stay', title: 'Nacht 1', startsOn: '2026-09-12', endsOn: '2026-09-13' })],
          },
        ],
      }),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(luecke.punkte.some((eintrag) => eintrag.signal === 'coverage.unterkunft' || eintrag.signal === 'coverage.fluege'), true)
    assert.equal(luecke.leerstand, null)
    assert.notEqual(luecke.leerstand, 'nichts_dringend_geprueft')

    const sauber = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(sauber.leerstand, 'nichts_dringend_geprueft')
    assert.equal(sauber.punkte.length, 0)
  })

  test('Safety unavailable und Seasonal insufficient_context bleiben beide erkennbar', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      safetyEvaluations: [safetyUnavailable()],
      seasonalEvaluations: [seasonalInsufficient()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'safety.unavailable' && eintrag.lage === 'unavailable'), true)
    assert.equal(
      sicht.punkte.some((eintrag) => eintrag.signal === 'seasonal.insufficient_context' && eintrag.lage === 'insufficient_context'),
      true,
    )
    assert.equal(
      sicht.punkte.some((eintrag) =>
        eintrag.lage === 'warning' ||
        eintrag.lage === 'known_gap' ||
        eintrag.lage === 'stale' ||
        eintrag.lage === 'error' ||
        eintrag.lage === 'unknown',
      ),
      false,
    )
    assert.equal(sicht.leerstand, 'noch_nicht_pruefbar')
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })

  test('Safety/Seasonal ungeprüft und Official unavailable bleiben beide erkennbar', () => {
    const sicht = attentionAbleiten({
      reise: reiseOhneLuecken(),
      officialEvaluations: officialUnavailableVollstaendig(),
      orchestriereSafety: false,
      orchestriereSeasonal: false,
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'safety.ungeprueft' && eintrag.lage === 'ungeprueft'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'seasonal.ungeprueft' && eintrag.lage === 'ungeprueft'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'official.unavailable' && eintrag.lage === 'unavailable'), true)
    assert.equal(
      sicht.punkte.some((eintrag) =>
        eintrag.lage === 'warning' ||
        eintrag.lage === 'known_gap' ||
        eintrag.lage === 'stale' ||
        eintrag.lage === 'error' ||
        eintrag.lage === 'unknown',
      ),
      false,
    )
    assert.equal(sicht.leerstand, 'noch_nicht_geprueft')
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })
})

describe('geschützte item.date_mismatch-Regression', () => {
  function reiseMitAbweichung(): Trip {
    return reise({
      origin: 'Ubud',
      originPlaceId: null,
      party: vollstaendigeParty(),
      days: [
        {
          id: 'day-1',
          stageId: 'stage-1',
          dayIndex: 1,
          dayDate: '2026-09-19',
          title: null,
          items: [
            punkt({
              id: 'stay-1',
              kind: 'stay',
              title: 'Hotel',
              startsOn: '2026-09-12',
              endsOn: '2026-09-16',
            }),
            punkt({
              id: 'dom-1',
              kind: 'activity',
              title: 'Dom',
              startsOn: '2026-09-12',
              priceAmount: 18,
              provider: 'getyourguide',
            }),
          ],
        },
      ],
    })
  }

  test('Safety-critical bleibt vor der Terminabweichung', () => {
    const sicht = attentionAbleiten({
      reise: reiseMitAbweichung(),
      safetyEvaluations: [safetyWarnung('critical_warning', 'safe-date')],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(sicht.punkte[0]?.signal, 'safety.critical_warning')
    assert.equal(sicht.punkte[0]?.schwere, 'blockierend')
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'item.date_mismatch'), true)
    assert.equal(sicht.leerstand, null)
  })

  test('aktive Terminabweichung unterdrückt den irreführenden All-clear', () => {
    const sicht = attentionAbleiten({
      reise: reiseMitAbweichung(),
      safetyEvaluations: [safetyLeer()],
      seasonalEvaluations: [seasonalLeer()],
      officialEvaluations: officialVollstaendig(),
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'item.date_mismatch' && eintrag.lage === 'stale'), true)
    assert.equal(sicht.leerstand, null)
    assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
  })

  test('sichtbares Limit und Official-fail-closed bleiben neben der Abweichung erhalten', () => {
    const sicht = attentionAbleiten({
      reise: reiseMitAbweichung(),
      safetyEvaluations: [safetyUnavailable()],
      seasonalEvaluations: [seasonalInsufficient()],
      officialEvaluations: officialVollstaendig(),
      sichtbarLimit: 2,
    })
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'item.date_mismatch'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'safety.unavailable'), true)
    assert.equal(sicht.punkte.some((eintrag) => eintrag.signal === 'seasonal.insufficient_context'), true)
    assert.equal(sicht.sichtbar.length, 2)
    assert.equal(sicht.weitere.length, sicht.punkte.length - 2)
    assert.equal(sicht.sichtbar.some((eintrag) => eintrag.signal === 'safety.critical_warning'), false)
    assert.equal(sicht.leerstand, null)
  })
})

describe('Official Attention trägt ausschließlich explizite Preparation-Navigation', () => {
  for (const [status, freshness, bereich] of [
    ['insufficient_context', 'current', 'reisende-dokumente'],
    ['unavailable', 'provider_unavailable', 'offizielle-anforderungen'],
    ['unknown', 'never_checked', 'offizielle-anforderungen'],
    ['current', 'stale', 'offizielle-anforderungen'],
  ] as const) {
    test(`${status}/${freshness}: exakte vorhandene Traveller-Ref, unveränderte Evaluation`, () => {
      const aktuell = reiseOhneLuecken()
      const evaluations = officialVollstaendig().map((ev) => ({ ...ev, status, freshness }))
      const vorher = structuredClone({ aktuell, evaluations })
      const attention = attentionAbleiten({ reise: aktuell, officialEvaluations: evaluations })
      const refs = new Set(aktuell.party!.map((person) => person.clientRef))
      const punkte = attention.punkte.filter((punkt) => punkt.signal.startsWith('official.'))
      assert.ok(punkte.length > 0)
      for (const punkt of punkte) {
        assert.equal(punkt.aktion?.preparationZiel?.bereich, bereich)
        assert.ok(refs.has(punkt.aktion!.preparationZiel!.travellerClientRef!))
      }
      assert.deepEqual({ aktuell, evaluations }, vorher)
    })
  }

  test('reiseweites insufficient-context ohne bestimmte Person bleibt section-only; Coverage unverändert', () => {
    const attention = attentionAbleiten({ reise: reise({ party: [] }) })
    const official = attention.punkte.find((punkt) => punkt.signal === 'official.insufficient_context')
    assert.deepEqual(official?.aktion, {
      art: 'bereich', bereich: 'uebersicht', preparationZiel: { bereich: 'reisende-dokumente' },
    })
    for (const bereich of ['fluege', 'unterkunft'] as const) {
      assert.deepEqual(attention.punkte.find((punkt) => punkt.signal === `coverage.${bereich}`)?.aktion, { art: 'bereich', bereich })
    }
  })
})


describe('Flight coverage proof guard — Attention', () => {
  function reiseMitFluegen(falsch: boolean, mitFacts = true): Trip {
    const basis = reiseOhneLuecken()
    const segment = itineraryDirekt().legs[0]!.segments[0]!
    return reise({
      ...basis, origin: 'Zürich', originPlaceId: falsch ? 'geonames:2657896' : 'airport:ZRH',
      stages: [{ ...basis.stages[0]!, name: falsch ? 'Florenz' : 'Bangkok', countryCode: falsch ? 'IT' : 'TH',
        arrivalDate: '2026-11-01', departureDate: '2026-11-05' }],
      ohneTag: ['2026-11-01', '2026-11-05'].map((datum, index) => punkt({
        id: `flug-${index}`, kind: 'flight', title: index === 0 ? 'Hinflug' : 'Rückflug',
        dayId: null, startsOn: datum, bookingStatus: 'booked', bookingSource: 'user',
        routeItinerary: {
          ...itineraryDirekt(), legs: [{ segments: [{ ...segment,
            origin: falsch ? flughafenPunkt('NRT', mitFacts ? TEST_FLUGHAFEN_REFS : {}) : index === 0 ? segment.origin : segment.destination,
            destination: falsch ? flughafenPunkt('LAX', mitFacts ? TEST_FLUGHAFEN_REFS : {}) : index === 0 ? segment.destination : segment.origin,
            departureDate: datum, arrivalDate: datum,
          }] }],
        },
      })),
    })
  }

  for (const mitFacts of [false, true]) {
    test(`zwei falsche gebuchte Flüge lassen Flight Attention bestehen: Facts ${mitFacts}`, () => {
      const aktuell = reiseMitFluegen(true, mitFacts)
      const sicht = attentionAbleiten({ reise: aktuell })
      const flugAttention = sicht.punkte.filter((eintrag) => eintrag.signal === 'coverage.fluege')
      assert.equal(flugAttention.length, 1)
      assert.equal(flugAttention[0]?.lage, 'unknown')
      assert.deepEqual(flugAttention[0]?.aktion, { art: 'bereich', bereich: 'fluege' })
      assert.notEqual(sicht.leerstand, 'nichts_dringend_geprueft')
      assert.deepEqual(sicht, attentionAbleiten({ reise: aktuell, ohneTag: aktuell.ohneTag }))
    })
  }

  test('nur vollständig bewiesene Flugabdeckung entfernt das Coverage-Signal', () => {
    const aktuell = reiseMitFluegen(false)
    assert.equal(attentionAbleiten({ reise: aktuell }).punkte.some((eintrag) => eintrag.signal === 'coverage.fluege'), false)
    const ohneBeweis = structuredClone(aktuell)
    ohneBeweis.ohneTag[0]!.routeItinerary = null
    assert.equal(attentionAbleiten({ reise: ohneBeweis }).punkte.some((eintrag) => eintrag.signal === 'coverage.fluege'), true)
  })

  test('ein zweiter gleichdatiger Kandidat hält Flight Attention offen', () => {
    const aktuell = reiseMitFluegen(false)
    aktuell.ohneTag.push({ ...aktuell.ohneTag[0]!, id: 'alternative' })
    assert.equal(attentionAbleiten({ reise: aktuell }).punkte.some((eintrag) => eintrag.signal === 'coverage.fluege'), true)
  })
})
