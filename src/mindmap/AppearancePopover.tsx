import type { RefObject } from 'react'
import { ChoiceGroup } from '../components/ui/choice-group'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../components/ui/popover'
import { NODE_COLORS } from '../graph/model'
import type { ColorMode, NodeAppearance } from '../graph/model'
import { Icon } from '../icons/Icon'
import { ICON_LABELS, ICON_NAMES } from '../icons/names'
import { getColorValue, getNodeColor } from './appearance'

const MODES: { value: ColorMode; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'left', label: 'Left border' },
  { value: 'all', label: 'All borders' },
]

const COLORS = NODE_COLORS.map((color) => ({
  value: color,
  label: color[0].toUpperCase() + color.slice(1),
  content: (
    <span className="size-4" style={{ background: getColorValue(color) }} />
  ),
}))

const ICONS = ICON_NAMES.map((name) => ({
  value: name,
  label: ICON_LABELS[name],
  content: <Icon name={name} size={16} />,
}))

type Props = {
  appearance: NodeAppearance
  onChange: (change: Partial<NodeAppearance>) => void
  onOpen: () => void
  /** Takes focus on close, so the node's keys work again. */
  nodeRef: RefObject<HTMLElement | null>
}

/** The node's icon, which opens the icon and color settings. */
export function AppearancePopover({
  appearance,
  onChange,
  onOpen,
  nodeRef,
}: Props) {
  const { colorMode, color, icon } = appearance
  return (
    // Modal, because the popover can't follow the node if the canvas moves.
    <Popover modal onOpenChange={(open) => open && onOpen()}>
      <PopoverTrigger
        tabIndex={-1}
        aria-label={`Icon: ${ICON_LABELS[icon]}. Change icon and color`}
        className="mt-2.5 ml-2.5 flex size-6 shrink-0 items-center justify-center text-sm text-muted transition-colors hover:bg-hover data-popup-open:bg-hover"
        style={{ color: getNodeColor(appearance) }}
      >
        <Icon name={icon} />
      </PopoverTrigger>
      <PopoverContent align="start" finalFocus={nodeRef}>
        <ChoiceGroup
          label="Color mode"
          options={MODES}
          value={colorMode}
          onValueChange={(value) => onChange({ colorMode: value })}
          className="grid grid-cols-3"
          optionClassName="border-border data-checked:border-foreground"
        />
        <ChoiceGroup
          label="Color"
          options={COLORS}
          value={colorMode === 'none' ? null : color}
          onValueChange={(value) =>
            // Choosing a color on an uncolored node should show it.
            onChange({
              color: value,
              colorMode: colorMode === 'none' ? 'left' : colorMode,
            })
          }
          className="grid grid-cols-8"
        />
        <ChoiceGroup
          label="Icon"
          options={ICONS}
          value={icon}
          onValueChange={(value) => onChange({ icon: value })}
          className="grid grid-cols-8"
        />
      </PopoverContent>
    </Popover>
  )
}
