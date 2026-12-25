import { memo } from 'react'
import type { NodeContentProps } from '../node-views'
import { EntityDetails } from './EntityDetails'
import { EntityEditor } from './EntityEditor'

/** Shows only the name until it's edited or expanded, which shows its type and properties. */
export const EntityNode = memo(function EntityNode({
  data,
  entityType,
  isEditing,
  isExpanded,
  onChange,
  onDone,
}: NodeContentProps<`entity:${string}`>) {
  const typeLabel = entityType?.label ?? 'Entity'

  if (isEditing) {
    return (
      <EntityEditor
        typeLabel={typeLabel}
        data={data}
        onChange={onChange}
        onDone={onDone}
      />
    )
  }

  if (isExpanded) {
    return <EntityDetails typeLabel={typeLabel} data={data} />
  }

  return (
    <div className="pr-2.5 pl-1 text-base wrap-break-word whitespace-pre-wrap">
      {data.label || <span className="text-muted">Untitled</span>}
    </div>
  )
})
