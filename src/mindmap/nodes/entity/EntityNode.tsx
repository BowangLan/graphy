import { memo } from 'react'
import type { NodeContentProps } from '../node-views'
import { EntityEditor } from './EntityEditor'
import { EntitySummary } from './EntitySummary'

export const EntityNode = memo(function EntityNode({
  data,
  entityType,
  isExpanded,
  isEditing,
  onChange,
  onDone,
}: NodeContentProps<`entity:${string}`>) {
  const typeLabel = entityType?.label ?? 'Entity'

  return isEditing ? (
    <EntityEditor
      typeLabel={typeLabel}
      data={data}
      onChange={onChange}
      onDone={onDone}
    />
  ) : (
    <EntitySummary typeLabel={typeLabel} data={data} isExpanded={isExpanded} />
  )
})
