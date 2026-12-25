import { memo } from 'react'
import type { EntityNodeType } from '../../graph/model'
import { useEntityTypes } from '../state/store'
import { EntityTypeItem } from './EntityTypeItem'

type Props = {
  expandedType: EntityNodeType | null
  onExpandedTypeChange: (type: EntityNodeType | null) => void
}

export const EntityTypeList = memo(function EntityTypeList({
  expandedType,
  onExpandedTypeChange,
}: Props) {
  const entityTypes = useEntityTypes()

  return (
    <div className="flex flex-col gap-1.5">
      {entityTypes.length === 0 ? (
        <p className="text-base text-muted">
          No entity types yet. Add one below to turn this canvas into a typed
          graph.
        </p>
      ) : (
        entityTypes.map((entity) => (
          <EntityTypeItem
            key={entity.type}
            entity={entity}
            isExpanded={expandedType === entity.type}
            onExpandedTypeChange={onExpandedTypeChange}
          />
        ))
      )}
    </div>
  )
})
