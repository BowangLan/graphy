import type { NodeAppearance, NodeColor } from '../../graph/model'
import { useEventCallback } from '../../hooks/use-event-callback'
import { ColorModePicker } from './ColorModePicker'
import { ColorPicker } from './ColorPicker'
import { IconPicker } from './IconPicker'

type Props = {
  appearance: NodeAppearance
  onChange: (change: Partial<NodeAppearance>) => void
}

/** Color mode, color and icon, for a node or a whole entity type. */
export function AppearanceFields({ appearance, onChange }: Props) {
  const { colorMode, color, icon } = appearance

  const changeMode = useEventCallback((value: NodeAppearance['colorMode']) =>
    onChange({ colorMode: value }),
  )
  const changeColor = useEventCallback((value: NodeColor) =>
    // Choosing a color on something uncolored should show it.
    onChange({
      color: value,
      colorMode: colorMode === 'none' ? 'left' : colorMode,
    }),
  )
  const changeIcon = useEventCallback((value: NodeAppearance['icon']) =>
    onChange({ icon: value }),
  )

  return (
    <>
      <ColorModePicker value={colorMode} onValueChange={changeMode} />
      <ColorPicker
        value={colorMode === 'none' ? null : color}
        onValueChange={changeColor}
      />
      <IconPicker value={icon} onValueChange={changeIcon} />
    </>
  )
}
