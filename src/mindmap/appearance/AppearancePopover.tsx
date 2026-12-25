import { memo, type RefObject } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import type {
  EntityTypeConfig,
  NodeAppearance,
  NodeType,
} from '../../graph/model'
import { Icon } from '../../icons/Icon'
import { ICON_LABELS } from '../../icons/names'
import { AppearanceFields } from './AppearanceFields'
import { getNodeColor } from './colors'
import { NodeTypePicker } from './NodeTypePicker'

type Props = {
  nodeType: NodeType
  entityTypes: readonly EntityTypeConfig[]
  appearance: NodeAppearance
  onChange: (change: Partial<NodeAppearance>) => void
  onTypeChange: (type: NodeType) => void
  onOpen: () => void
  /** Takes focus on close, so the node's keys work again. */
  nodeRef: RefObject<HTMLElement | null>
}

/** The node's icon, which opens the entity type, icon, and color settings. */
export const AppearancePopover = memo(function AppearancePopover({
  nodeType,
  entityTypes,
  appearance,
  onChange,
  onTypeChange,
  onOpen,
  nodeRef,
}: Props) {
  const { icon } = appearance

  return (
    // Modal, because the popover can't follow the node if the canvas moves.
    <Popover modal onOpenChange={(open) => open && onOpen()}>
      <PopoverTrigger
        tabIndex={-1}
        aria-label={`Icon: ${ICON_LABELS[icon]}. Change entity type, icon and color`}
        className="-mt-0.5 ml-2 flex size-5 shrink-0 items-center justify-center text-base text-muted transition-colors hover:bg-hover data-popup-open:bg-hover"
        style={{ color: getNodeColor(appearance) }}
      >
        <Icon name={icon} />
      </PopoverTrigger>
      <PopoverContent align="start" finalFocus={nodeRef}>
        {entityTypes.length > 0 && (
          <NodeTypePicker
            entityTypes={entityTypes}
            value={nodeType}
            onValueChange={onTypeChange}
          />
        )}
        <AppearanceFields appearance={appearance} onChange={onChange} />
      </PopoverContent>
    </Popover>
  )
})
