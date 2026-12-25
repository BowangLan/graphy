import { memo } from 'react'
import type { EntityProperty } from '../../../graph/model'

type Props = { properties: readonly EntityProperty[] }

export const EntityProperties = memo(function EntityProperties({
  properties,
}: Props) {
  return (
    <dl className="flex flex-col gap-0.5 border-t border-border pt-1.5">
      {properties.map((property, index) => (
        <div
          key={`${property.key}-${index}`}
          className="flex items-baseline justify-between gap-2 text-sm"
        >
          <dt className="shrink-0 text-muted">{property.key}</dt>
          <dd className="min-w-0 truncate text-right text-foreground">
            {property.value}
          </dd>
        </div>
      ))}
    </dl>
  )
})
