import { memo } from 'react'
import { CloseIcon } from '../../../components/ui/icons'
import type { EntityProperty } from '../../../graph/model'
import { onEnter } from '../on-enter'

type Props = {
  index: number
  property: EntityProperty
  onChange: (index: number, change: Partial<EntityProperty>) => void
  onRemove: (index: number) => void
  onDone: () => void
}

/** The key and value inputs for one property. */
export const PropertyRow = memo(function PropertyRow({
  index,
  property,
  onChange,
  onRemove,
  onDone,
}: Props) {
  return (
    <div className="flex items-center gap-1">
      <input
        type="text"
        aria-label="Property Key"
        placeholder="key"
        className="w-16 min-w-0 border border-border bg-background px-1.5 py-0.5 text-sm text-muted outline-none focus:border-border-strong focus:text-foreground"
        value={property.key}
        onChange={(event) => onChange(index, { key: event.target.value })}
        onKeyDown={onEnter(onDone)}
      />
      <input
        type="text"
        aria-label="Property Value"
        placeholder="value"
        className="min-w-0 flex-1 border border-border bg-background px-1.5 py-0.5 text-sm text-foreground outline-none focus:border-border-strong"
        value={property.value}
        onChange={(event) => onChange(index, { value: event.target.value })}
        onKeyDown={onEnter(onDone)}
      />
      <button
        type="button"
        aria-label="Remove Property"
        onClick={() => onRemove(index)}
        className="flex size-5 shrink-0 items-center justify-center text-muted transition-colors hover:bg-hover hover:text-foreground"
      >
        <CloseIcon width={10} height={10} />
      </button>
    </div>
  )
})
