import { memo } from 'react'
import { useEntityTypes } from '../state/store'
import { EntityTypeItem } from './EntityTypeItem'

export const EntityTypeList = memo(function EntityTypeList() {
  const entityTypes = useEntityTypes()

  return (
    <div className="flex flex-col gap-1.5">
      {entityTypes.length === 0 ? (
        <p className="text-base text-muted">
          No entity types yet. Add one to turn this canvas into a typed graph.
        </p>
      ) : (
        entityTypes.map((entity) => (
          <EntityTypeItem key={entity.type} entity={entity} />
        ))
      )}
    </div>
  )
})
