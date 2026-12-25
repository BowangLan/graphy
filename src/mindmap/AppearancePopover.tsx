import type { ReactNode, RefObject } from 'react'
import { ChoiceGroup } from '../components/ui/choice-group'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../components/ui/popover'
import type {
  ColorMode,
  EntityTypeConfig,
  NodeAppearance,
  NodeType,
} from '../graph/model'
import { Icon } from '../icons/Icon'
import { ICON_LABELS, ICON_NAMES } from '../icons/names'
import { getColorValue, getNodeColor } from './appearance'
import { COLOR_OPTIONS } from './color-options'

const MODES: { value: ColorMode; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'left', label: 'Left border' },
  { value: 'all', label: 'All borders' },
]

const ICONS = ICON_NAMES.map((name) => ({
  value: name,
  label: ICON_LABELS[name],
  content: <Icon name={name} size={14} />,
}))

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
export function AppearancePopover({
  nodeType,
  entityTypes,
  appearance,
  onChange,
  onTypeChange,
  onOpen,
  nodeRef,
}: Props) {
  const { colorMode, color, icon } = appearance
  const typeOptions: { value: NodeType; label: string; content: ReactNode }[] = [
    ...entityTypes.map((entity) => ({
      value: entity.type as NodeType,
      label: entity.label,
      content: (
        <span className="flex items-center gap-1.5 px-1.5 text-sm">
          <span
            className="flex shrink-0 items-center"
            style={{
              color:
                entity.colorMode === 'none'
                  ? undefined
                  : getColorValue(entity.color),
            }}
          >
            <Icon name={entity.icon} size={13} />
          </span>
          <span className="truncate">{entity.label}</span>
        </span>
      ),
    })),
    {
      value: 'text' as NodeType,
      label: 'Note',
      content: (
        <span className="flex items-center gap-1.5 px-1.5 text-sm">
          <Icon name="text" size={13} />
          <span>Note</span>
        </span>
      ),
    },
  ]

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
          <ChoiceGroup
            label="Entity type"
            options={typeOptions}
            value={nodeType}
            onValueChange={onTypeChange}
            className="grid grid-cols-2"
            optionClassName="justify-start border-border data-checked:border-foreground"
          />
        )}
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
          options={COLOR_OPTIONS}
          value={colorMode === 'none' ? null : color}
          onValueChange={(value) =>
            // Choosing a color on an uncolored node should show it.
            onChange({
              color: value,
              colorMode: colorMode === 'none' ? 'left' : colorMode,
            })
          }
          className="grid grid-cols-8"
          optionClassName="h-auto aspect-square p-0.5"
        />
        <ChoiceGroup
          label="Icon"
          options={ICONS}
          value={icon}
          onValueChange={(value) => onChange({ icon: value })}
          className="grid grid-cols-8"
          optionClassName="h-auto aspect-square"
        />
      </PopoverContent>
    </Popover>
  )
}
