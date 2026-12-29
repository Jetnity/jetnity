'use client'

import { Check, Plus } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode, type Ref } from 'react'

type Option<T extends string> = { id: T; label: string; accessibleLabel?: string }
type Choice<T extends string> = {
  label: string
  options: readonly Option<T>[]
  value: T
  onChange: (id: T) => void
  disabled?: boolean
}

/** Nur die Leiste verschieben, nie die Seite oder den Fokus. */
function useVisibleChoice(value: string) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const row = ref.current
    const selected = row?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!row || !selected) return
    const outer = row.getBoundingClientRect()
    const inner = selected.getBoundingClientRect()
    row.scrollLeft += Math.min(0, inner.left - outer.left) || Math.max(0, inner.right - outer.right)
  }, [value])
  return ref
}

export function DestinationChipBar<T extends string>({ label, options, value, onChange, disabled, children, selectedRef }: Choice<T> & {
  children?: ReactNode
  selectedRef?: Ref<HTMLButtonElement>
}) {
  const row = useVisibleChoice(value)
  return (
    <div role="group" aria-label={label} ref={row} className="trip-chips no-scrollbar flex w-fit max-w-full gap-2 overflow-x-auto">
      {options.map(({ id, label, accessibleLabel }) => (
        <button key={id} ref={id === value ? selectedRef : undefined} type="button" disabled={disabled}
          aria-pressed={id === value} aria-label={accessibleLabel} onClick={() => onChange(id)}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-3.5 text-sm font-medium text-foreground hover:bg-black/[0.08] focus-visible:-outline-offset-2">
          {id === value && <Check size={14} aria-hidden="true" />}
          {label}
        </button>
      ))}
      {children}
    </div>
  )
}

export function SegmentedControl<T extends string>({ label, options, value, onChange, disabled }: Choice<T>) {
  const row = useVisibleChoice(value)
  return (
    <div role="group" aria-label={label} ref={row}
      className="trip-segments no-scrollbar inline-flex w-fit max-w-full overflow-x-auto rounded-xl bg-black/[0.045] p-1 align-middle">
      {options.map(({ id, label, accessibleLabel }, index) => (
        <button type="button" key={id} aria-pressed={id === value} disabled={disabled} aria-label={accessibleLabel}
          tabIndex={id === value || (index === 0 && !options.some(o => o.id === value)) ? 0 : -1}
          onClick={() => onChange(id)}
          onKeyDown={event => {
            const count = options.length
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1
              : event.key === 'ArrowRight' ? (index + 1) % count
                : event.key === 'ArrowLeft' ? (index + count - 1) % count : null
            if (next === null) return
            event.preventDefault()
            const target = row.current?.querySelectorAll('button')[next]
            target?.focus()
            target?.click()
          }}
          className="min-h-10 shrink-0 whitespace-nowrap rounded-[9px] px-3 text-meta font-semibold text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm sm:px-4">
          {label}
        </button>
      ))}
    </div>
  )
}

export function InlineSecondaryAction({ children, onClick, expanded }: {
  children: ReactNode
  onClick: () => void
  expanded?: boolean
}) {
  return (
    <button type="button" onClick={onClick} aria-expanded={expanded}
      className="inline-flex min-h-10 w-fit max-w-full items-center gap-2 rounded-lg text-left text-sm font-semibold text-foreground hover:underline">
      <Plus size={16} className="shrink-0" aria-hidden="true" />{children}
    </button>
  )
}
