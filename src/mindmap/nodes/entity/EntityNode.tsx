import { memo } from 'react'
import type { NodeContentProps } from '../node-views'
import { EntityEditor } from './EntityEditor'

/** Shows only the name until it's edited, which shows its type and properties. */
export const EntityNode = memo(function EntityNode({
  data,
  entityType,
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
    <div className="pr-2.5 pl-1 text-base wrap-break-word whitespace-pre-wrap">
      {data.label || <span className="text-muted">Untitled</span>}
    </div>
  )
})
