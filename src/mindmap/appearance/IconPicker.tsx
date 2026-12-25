import { memo } from 'react'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { Icon } from '../../icons/Icon'
import { ICON_LABELS, ICON_NAMES, type IconName } from '../../icons/names'

const ICONS = ICON_NAMES.map((name) => ({
  value: name,
  label: ICON_LABELS[name],
  content: <Icon name={name} size={14} />,
}))

type Props = { value: IconName; onValueChange: (value: IconName) => void }

export const IconPicker = memo(function IconPicker({
  value,
  onValueChange,
}: Props) {
  return (
    <ChoiceGroup
      label="Icon"
      options={ICONS}
      value={value}
      onValueChange={onValueChange}
      className="grid grid-cols-8"
      optionClassName="h-auto aspect-square"
    />
  )
})
