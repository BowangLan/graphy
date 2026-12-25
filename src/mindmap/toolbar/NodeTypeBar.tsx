import { memo, useMemo } from 'react'
import { Button } from '../../components/ui/button'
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

  const counts = useMemo(() => {
    const map = new Map<NodeType, number>()
    for (const node of nodes) {
      map.set(node.type, (map.get(node.type) ?? 0) + 1)
    }
    return map
  }, [nodes])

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
        className="border-l border-border px-2.5 text-sm"
      >
        <Icon name="settings" size={13} />
        Types
      </Button>
    </div>
  )
})
