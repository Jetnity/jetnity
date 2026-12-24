'use client'

import { useState } from 'react'
import Link from 'next/link'
import { removeSavedOffer, saveRentalOffer } from '@/lib/saved-offers/actions'
import Merkherz from './Merkherz'
import { useRentalHearts } from './RentalHearts'

export default function RentalHeart({ offerId, token, title, context, disabled }: {
  offerId: string; token: string; title: string; disabled: boolean
  context: { destination: string | null; starts_on: string | null; ends_on: string | null; starts_at: string | null; ends_at: string | null }
}) {
  const hearts = useRentalHearts()
  const savedId = hearts.ids[offerId] ?? null
  const setSavedId = (id: string | null) => hearts.set(offerId, id)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const offen = hearts.loading || !!hearts.error
  return <>
    <Merkherz className="absolute right-2 top-2 z-[1]" titel={title} gemerkt={offen ? undefined : !!savedId}
      beschaeftigt={busy || hearts.loading} disabled={disabled && !savedId}
      hinweis={hearts.error ? 'Merkstatus offen' : undefined} onClick={async () => {
      if (hearts.error) { setMessage(hearts.error); return }
      setBusy(true); setMessage('')
      try {
        if (savedId) { const result = await removeSavedOffer(savedId); if (result.ok) { setSavedId(null); setMessage('Aus deiner Merkliste entfernt.') } else setMessage(result.message) }
        else { const result = await saveRentalOffer({ token, context }); if (result.ok) { setSavedId(result.value.id); setMessage('In deinem Konto gemerkt.') } else setMessage(result.message) }
      } catch { setMessage('Speichern konnte nicht bestätigt werden. Bitte prüfe deine Merkliste und versuche es bei Bedarf erneut.') }
      finally { setBusy(false) }
    }} />
    {message && <p role="status" className="mb-3 text-xs leading-5 text-ink-700">{message} <Link href="/account/merkliste" className="underline">Merkliste öffnen</Link></p>}
  </>
}
