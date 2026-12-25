import { memo } from 'react'
import { ChoiceGroup } from '../../components/ui/choice-group'
import type { NodeColor } from '../../graph/model'
import { COLOR_OPTIONS } from './color-options'

type Props = {
  /** Null when nothing is colored. */
  value: NodeColor | null
  onValueChange: (value: NodeColor) => void
}

export const ColorPicker = memo(function ColorPicker({
  value,
  onValueChange,
}: Props) {
  return (
    <ChoiceGroup
      label="Color"
      options={COLOR_OPTIONS}
      value={value}
      onValueChange={onValueChange}
      className="grid grid-cols-8"
      optionClassName="h-auto aspect-square p-0.5"
    />
  )
})
