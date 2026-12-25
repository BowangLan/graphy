import { memo } from 'react'
import { Button } from '../../components/ui/button'
import type { NodeType } from '../../graph/model'
import { Icon } from '../../icons/Icon'
import { useEntityTypes } from '../state/store'
import { NodeTypeButton } from './NodeTypeButton'

type Props = {
  activeType: NodeType
  onActiveTypeChange: (type: NodeType) => void
  onOpenTypes: () => void
}

/** Chooses the type of new nodes. */
export const NodeTypeBar = memo(function NodeTypeBar({
  activeType,
  onActiveTypeChange,
  onOpenTypes,
}: Props) {
  const entityTypes = useEntityTypes()

  return (
    <div className="flex flex-wrap items-center border border-border bg-surface">
      {entityTypes.map((entity) => (
        <NodeTypeButton
          key={entity.type}
          entity={entity}
          isActive={activeType === entity.type}
          onSelect={onActiveTypeChange}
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
