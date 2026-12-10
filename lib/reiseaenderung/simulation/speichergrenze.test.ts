import { strict as assert } from 'node:assert'
import test from 'node:test'
import { fixture } from '@/scripts/direct-trip-editing-1/fixture'
import { bedeutung, fingerprint } from '../direct/bestaetigung'
import { manuellSpeichern, manuellVorschau } from '../direct/speichern'

test('Verbindliche Ausgangsfassung vor der einzigen Transaktion lesen', async () => {
  const basis = fixture()
  const v = await manuellVorschau(basis, {budgetAmount:800}, '12345678-6789-4567-8123-456789012345')
  assert(v.ok)
  const request = {...v.vorschau.anfrage, basisHash: await fingerprint(bedeutung(basis))}
  let writes = 0
  let current: typeof basis = {...basis,budgetAmount:700}
  const ports = {
    lesen:async () => current,
    schreiben:async (trip:typeof basis, mutation:string, revision:number) => {
      writes++
      current = {...trip,lastMutationId:mutation,revision:revision+1}
      return {konflikt:false}
    },
  }
  const konflikt = await manuellSpeichern(request,ports)
  assert(!konflikt.ok)
  assert.equal(konflikt.art,'konflikt')
  assert.equal(writes,0)
  current = basis
  assert((await manuellSpeichern(request,ports)).ok)
  assert.equal(writes,1)
})
