import { memo } from 'react'
import { ChoiceGroup } from '../../components/ui/choice-group'
import type { ColorMode } from '../../graph/model'

const MODES: { value: ColorMode; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'left', label: 'Left Border' },
  { value: 'all', label: 'All Borders' },
]

type Props = { value: ColorMode; onValueChange: (value: ColorMode) => void }

export const ColorModePicker = memo(function ColorModePicker({
  value,
  onValueChange,
}: Props) {
  return (
    <ChoiceGroup
      label="Color Mode"
      options={MODES}
      value={value}
      onValueChange={onValueChange}
      className="grid grid-cols-3"
      optionClassName="border-border data-checked:border-foreground"
    />
  )
})
