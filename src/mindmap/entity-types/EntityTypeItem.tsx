import { memo } from 'react'
import { cn } from '../../components/ui/cn'
import type { EntityNodeType, EntityTypeConfig } from '../../graph/model'
import { Icon } from '../../icons/Icon'
import { getNodeColor } from '../appearance/colors'
import { useGraph } from '../state/store'
import { EntityTypeEditor } from './EntityTypeEditor'

type Props = {
  entity: EntityTypeConfig
  isExpanded: boolean
  onExpandedTypeChange: (type: EntityNodeType | null) => void
}

/** An entity type and how many nodes use it. Expands to edit it. */
export const EntityTypeItem = memo(function EntityTypeItem({
  entity,
  isExpanded,
  onExpandedTypeChange,
}: Props) {
  const count = useGraph(
    ({ document }) =>
      document.nodes.filter((node) => node.type === entity.type).length,
  )

  return (
    <div className="border border-border bg-background">
      <button
        type="button"
        onClick={() => onExpandedTypeChange(isExpanded ? null : entity.type)}
        className={cn(
          'flex w-full items-center gap-2 px-2.5 py-2 text-left transition-colors hover:bg-hover',
          isExpanded && 'bg-hover',
        )}
      >
        <span
          className="flex size-4 shrink-0 items-center justify-center text-muted"
          style={{ color: getNodeColor(entity) }}
        >
          <Icon name={entity.icon} size={14} />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium text-foreground">
          {entity.label}
        </span>
        <span className="text-xs text-muted tabular-nums">{count}</span>
      </button>

      {isExpanded && (
        <EntityTypeEditor
          entity={entity}
          onRemoved={() => onExpandedTypeChange(null)}
        />
      )}
    </div>
  )
})
