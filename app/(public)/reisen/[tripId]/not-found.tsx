import Link from 'next/link'
import { Luggage } from 'lucide-react'

import { Statuskarte, statusAktionHaupt, statusAktionNeben } from '@/components/ui/statuskarte'

/**
 * Eine Kennung, zu der dieses Konto keine Reise hat. Ob es sie nie gab, ob sie gelöscht ist oder jemand anderem
 * gehört, bleibt offen: Wer eine fremde Kennung errät, soll nicht erfahren, dass sie existiert.
 */
export default function ReiseNichtGefunden() {
  return (
    <main className="px-4 py-14 sm:px-6 sm:py-20">
      <Statuskarte
        symbol={Luggage}
        titel="Diese Reise ist nicht in deinem Konto"
        aktionen={
          <>
            <Link href="/reisen" className={statusAktionHaupt}>Meine Reisen</Link>
            <Link href="/planen" className={statusAktionNeben}>Reise planen</Link>
          </>
        }
      >
        <p>Vielleicht wurde sie gelöscht, oder der Link gehört zu einem anderen Konto.</p>
      </Statuskarte>
    </main>
  )
}
