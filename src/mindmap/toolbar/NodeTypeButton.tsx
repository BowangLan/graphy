import { memo, type MouseEvent } from 'react'
import { cn } from '../../components/ui/cn'
import type { EntityTypeConfig, NodeType } from '../../graph/model'
import { Icon } from '../../icons/Icon'
import { getNodeColor } from '../appearance/colors'
import { useExploreStore } from '../state/explore'

type Props = {
  entity: EntityTypeConfig
  isActive: boolean
  count?: number
  isHidden?: boolean
  onSelect: (type: NodeType) => void
  onToggleHidden?: (type: NodeType) => void
}

export const NodeTypeButton = memo(function NodeTypeButton({
  entity,
  isActive,
  count,
  isHidden = false,
  onSelect,
  onToggleHidden,
}: Props) {
  const toggleLayer = () => {
    if (onToggleHidden) onToggleHidden(entity.type)
    else useExploreStore.getState().toggleHiddenType(entity.type)
  }

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.altKey) {
      event.preventDefault()
      toggleLayer()
      return
    }
    onSelect(entity.type)
  }

  return (
    <div
      className={cn(
        'group flex h-8 items-center border-r border-border transition-colors last:border-r-0 hover:bg-hover',
        isActive && !isHidden && 'bg-hover',
      )}
    >
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleClick}
        title={`Double-click canvas to add ${entity.label} · Alt+Click to toggle layer`}
        className={cn(
          'flex h-8 items-center gap-1.5 pr-1 pl-2.5 text-sm font-medium text-muted transition-colors group-hover:text-foreground',
          isActive && !isHidden && 'text-foreground',
          isHidden && 'opacity-50',
        )}
      >
        <span
          className="flex shrink-0 items-center"
          style={{ color: isHidden ? undefined : getNodeColor(entity) }}
        >
          <Icon name={entity.icon} size={13} />
        </span>
        <span className={cn(isHidden && 'line-through')}>{entity.label}</span>
        {count !== undefined && (
          <span className="text-xs text-muted tabular-nums">{count}</span>
        )}
      </button>
      <button
        type="button"
        aria-label={`Toggle ${entity.label} Layer`}
        aria-pressed={isHidden}
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          event.stopPropagation()
          toggleLayer()
        }}
        title={isHidden ? `Show ${entity.label} Layer` : `Hide ${entity.label} Layer`}
        className={cn(
          'flex h-8 w-6 shrink-0 items-center justify-center text-muted transition-opacity hover:text-foreground focus-visible:opacity-100',
          isHidden ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
        )}
      >
        {isHidden ? (
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M2 2l12 12M6.5 6.5a2.1 2.1 0 0 0 3 3M3.5 4.8C2.3 5.7 1.5 7 1.5 8c1.3 2.5 3.8 4 6.5 4 1.1 0 2.1-.3 3-.7M6.3 4.2A7 7 0 0 1 8 4c2.7 0 5.2 1.5 6.5 4-.5 1-1.3 1.9-2.2 2.6" />
          </svg>
        ) : (
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M1.5 8C2.8 5.5 5.3 4 8 4s5.2 1.5 6.5 4c-1.3 2.5-3.8 4-6.5 4S2.8 10.5 1.5 8Z" />
            <circle cx="8" cy="8" r="2" />
          </svg>
        )}
      </button>
    </div>
  )
})
