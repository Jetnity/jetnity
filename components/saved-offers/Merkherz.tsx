import { Heart } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Das eine Herz auf jeder Angebotskarte. `gemerkt === undefined` heisst: Stand nicht bekannt.
 * `geschuetzt` heisst: gemerkt, aber das Herz entfernt diesen Eintrag nicht; die Beschriftung verspricht es auch nicht.
 * Beschäftigt ist `aria-disabled` statt `disabled`, damit die Taste den Tastaturfokus behält.
 */
export default function Merkherz({ titel, gemerkt, geschuetzt = false, beschaeftigt = false, disabled = false, hinweis, className, onClick }: {
  titel: string
  gemerkt: boolean | undefined
  geschuetzt?: boolean
  beschaeftigt?: boolean
  disabled?: boolean
  hinweis?: string
  className?: string
  onClick: () => void
}) {
  return (
    <button type="button" data-merkherz aria-pressed={gemerkt} aria-busy={beschaeftigt || undefined}
      aria-label={`${geschuetzt ? 'In deiner Merkliste' : gemerkt ? 'Entfernen' : 'Merken'}: ${titel}`} title={hinweis ?? (geschuetzt ? 'In deiner Merkliste' : gemerkt ? 'Gemerkt' : 'Merken')}
      disabled={disabled} aria-disabled={beschaeftigt || undefined}
      onClick={() => { if (!beschaeftigt) onClick() }}
      className={cn('jet-bild-knopf grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line-300 shadow-card disabled:opacity-60 aria-disabled:cursor-progress', className)}>
      <Heart className="h-5 w-5" fill={gemerkt ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  )
}
