import { OPERATIONAL_STATE_LABEL, type OperationalValue } from '@/lib/admin/operational-value'
import { cn } from '@/lib/utils'

export default function OperationalTile({ item }: { item: OperationalValue }) {
  const measured = item.state === 'measured'
  return (
    <div data-operational-state={item.state} className="min-w-0 rounded-xl border border-border bg-background p-3 sm:p-4">
      <dt className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{item.label}</dt>
      <dd className="mt-2">
        <span
          aria-hidden={measured ? undefined : true}
          className={cn('block text-3xl font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere]', !measured && 'text-muted-foreground')}
        >
          {item.value}
        </span>
        <span className="mt-1 block text-xs font-medium text-foreground">{OPERATIONAL_STATE_LABEL[item.state]}</span>
        <span className="mt-1 block text-xs text-muted-foreground [overflow-wrap:anywhere]">{item.hint}</span>
      </dd>
    </div>
  )
}

export function OperationalTiles({ items }: { items: readonly OperationalValue[] }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-3">
      {items.map((item) => (
        <OperationalTile key={item.label} item={item} />
      ))}
    </dl>
  )
}
