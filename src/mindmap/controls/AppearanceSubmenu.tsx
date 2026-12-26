import {
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
} from '../../components/ui/menu'
import {
  NODE_COLORS,
  type ColorMode,
  type NodeAppearance,
  type NodeColor,
} from '../../graph/model'
import { getColorValue } from '../appearance/colors'

const COLOR_MODE_OPTIONS: readonly { value: ColorMode; label: string }[] = [
  { value: 'none', label: 'No Color' },
  { value: 'left', label: 'Left Bar' },
  { value: 'all', label: 'Full Border' },
]

type Props = {
  appearance: NodeAppearance
  onChange: (change: Partial<NodeAppearance>) => void
}

/** Submenu for changing a node's (or selection's) color mode and swatch. */
export function AppearanceSubmenu({ appearance, onChange }: Props) {
  return (
    <MenuSub>
      <MenuSubTrigger>Color</MenuSubTrigger>
      <MenuContent side="right" align="start" sideOffset={2} className="min-w-44">
        <MenuRadioGroup
          value={appearance.colorMode}
          onValueChange={(value) =>
            onChange({ colorMode: value as ColorMode })
          }
        >
          {COLOR_MODE_OPTIONS.map((option) => (
            <MenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuRadioGroup
          value={appearance.color}
          onValueChange={(value) =>
            onChange({
              color: value as NodeColor,
              colorMode:
                appearance.colorMode === 'none' ? 'left' : appearance.colorMode,
            })
          }
        >
          {NODE_COLORS.map((color) => (
            <MenuRadioItem key={color} value={color}>
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0"
                  style={{ background: getColorValue(color) }}
                />
                <span>{color[0].toUpperCase() + color.slice(1)}</span>
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </MenuSub>
  )
}
