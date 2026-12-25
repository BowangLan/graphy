import { memo } from 'react'
import { cn } from '../../components/ui/cn'
import type { EntityTypeConfig, NodeType } from '../../graph/model'
import { Icon } from '../../icons/Icon'
import { getNodeColor } from '../appearance/colors'

type Props = {
  entity: EntityTypeConfig
  isActive: boolean
  onSelect: (type: NodeType) => void
}

export const NodeTypeButton = memo(function NodeTypeButton({
  entity,
  isActive,
  onSelect,
}: Props) {
  return (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onSelect(entity.type)}
      title={`Double-click canvas to add ${entity.label}`}
      className={cn(
        'flex h-8 items-center gap-1.5 border-r border-border px-2.5 text-sm font-medium text-muted transition-colors last:border-r-0 hover:bg-hover hover:text-foreground',
        isActive && 'bg-hover text-foreground',
      )}
    >
      <span
        className="flex shrink-0 items-center"
        style={{ color: getNodeColor(entity) }}
      >
        <Icon name={entity.icon} size={13} />
      </span>
      <span>{entity.label}</span>
    </button>
  )
})
