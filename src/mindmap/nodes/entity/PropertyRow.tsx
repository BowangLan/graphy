import { memo, useState } from 'react'
import { CloseIcon } from '../../../components/ui/icons'
import type { EntityProperty } from '../../../graph/model'
import { onEnter } from '../on-enter'

type Props = {
  reservedKeys: readonly string[]
  index: number
  property: EntityProperty
  onChange: (index: number, change: Partial<EntityProperty>) => void
  onRemove: (index: number) => void
  onDone: () => void
}

/** The key and value inputs for one property. */
export const PropertyRow = memo(function PropertyRow({
  index,
  reservedKeys,
  property,
  onChange,
  onRemove,
  onDone,
}: Props) {
  // Keep an invalid draft local so typing through "Company" to "Company ID" works.
  const [conflict, setConflict] = useState<string | null>(null)
  return (
    <div className="flex items-center gap-1">
      <input
        type="text"
        aria-label="Property Key"
        placeholder="key"
        className="aria-invalid:text-danger w-16 min-w-0 border border-border bg-background px-1.5 py-0.5 text-sm text-muted outline-none focus:border-border-strong focus:text-foreground"
        value={conflict ?? property.key}
        aria-invalid={conflict !== null}
        title={
          conflict !== null
            ? 'This name belongs to a schema attribute.'
            : undefined
        }
        onBlur={() => setConflict(null)}
        onChange={(event) => {
          const key = event.target.value
          const reserved = reservedKeys.includes(key.trim().toLowerCase())
          setConflict(reserved ? key : null)
          if (!reserved) onChange(index, { key })
        }}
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
