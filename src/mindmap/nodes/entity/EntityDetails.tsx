import type { EntityNodeData } from '../../../graph/model'
import { EntityTypeLabel } from './EntityTypeLabel'

type Props = {
  typeLabel: string
  data: EntityNodeData
}

/** Read-only expanded view of an entity node, showing its type and properties. */
export function EntityDetails({ typeLabel, data }: Props) {
  const properties = data.properties.filter(
    ({ key, value }) => key.trim() || value.trim(),
  )

  return (
    <div className="flex flex-col gap-1.5 pr-2.5 pl-1">
      <EntityTypeLabel label={typeLabel} />
      <div className="text-base font-medium wrap-break-word whitespace-pre-wrap">
        {data.label || <span className="font-normal text-muted">Untitled</span>}
      </div>
      {properties.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-border pt-1.5">
          {properties.map((property, index) => (
            <div
              key={index}
              className="flex items-baseline justify-between gap-2 text-sm"
            >
              <span className="shrink-0 text-muted">
                {property.key}
                {property.derivedValues && ' · Derived'}
              </span>
              <span className="min-w-0 text-right wrap-break-word text-foreground">
                {property.value || '—'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
