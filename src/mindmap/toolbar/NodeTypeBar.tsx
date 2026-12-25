import { memo, useMemo } from 'react'
import { Button } from '../../components/ui/button'
import { ChevronDownIcon } from '../../components/ui/icons'
import type { NodeType } from '../../graph/model'
import { Icon } from '../../icons/Icon'
import { useExploreStore } from '../state/explore'
import { useEntityTypes, useGraph } from '../state/store'
import { NodeTypeButton } from './NodeTypeButton'

type Props = {
  activeType: NodeType
  onActiveTypeChange: (type: NodeType) => void
  onOpenTypes: () => void
}

/** Chooses the type of new nodes, shows live counts, and toggles type layer visibility. */
export const NodeTypeBar = memo(function NodeTypeBar({
  activeType,
  onActiveTypeChange,
  onOpenTypes,
}: Props) {
  const entityTypes = useEntityTypes()
  const nodes = useGraph(({ document }) => document.nodes)
  const hiddenTypes = useExploreStore((state) => state.hiddenTypes)
  const toggleHiddenType = useExploreStore((state) => state.toggleHiddenType)
  const nodeTypeBarExpanded = useExploreStore(
    (state) => state.nodeTypeBarExpanded,
  )
  const setNodeTypeBarExpanded = useExploreStore(
    (state) => state.setNodeTypeBarExpanded,
  )

  const counts = useMemo(() => {
    const map = new Map<NodeType, number>()
    for (const node of nodes) {
      map.set(node.type, (map.get(node.type) ?? 0) + 1)
    }
    return map
  }, [nodes])

  const isExpanded = nodeTypeBarExpanded ?? entityTypes.length > 0

  if (!isExpanded) {
    return (
      <div className="flex items-center border border-border bg-surface">
        <Button
          variant="ghost"
          size="default"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onOpenTypes}
          className="px-2.5 text-sm"
        >
          <Icon name="settings" size={13} />
          Types
        </Button>
        {entityTypes.length > 0 && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Expand Entity Types Bar"
            title="Expand Entity Types Bar"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setNodeTypeBarExpanded(true)}
            className="w-7 border-l border-border"
          >
            <ChevronDownIcon width={12} height={12} className="-rotate-90" />
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center border border-border bg-surface">
      {entityTypes.map((entity) => (
        <NodeTypeButton
          key={entity.type}
          entity={entity}
          isActive={activeType === entity.type}
          count={counts.get(entity.type) ?? 0}
          isHidden={hiddenTypes.has(entity.type)}
          onSelect={onActiveTypeChange}
          onToggleHidden={toggleHiddenType}
        />
      ))}
      <Button
        variant="ghost"
        size="default"
        onMouseDown={(event) => event.preventDefault()}
        onClick={onOpenTypes}
        className="px-2.5 text-sm"
      >
        <Icon name="settings" size={13} />
        Types
      </Button>
      {entityTypes.length > 0 && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Collapse Entity Types Bar"
          title="Collapse Entity Types Bar"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setNodeTypeBarExpanded(false)}
          className="w-7 border-l border-border"
        >
          <ChevronDownIcon width={12} height={12} className="rotate-90" />
        </Button>
      )}
    </div>
  )
})
