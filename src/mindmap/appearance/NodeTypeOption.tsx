import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/names'

type Props = {
  icon: IconName
  /** CSS color for the icon. */
  color?: string
  label: string
}

export function NodeTypeOption({ icon, color, label }: Props) {
  return (
    <span className="flex items-center gap-1.5 px-1.5 text-sm">
      <span className="flex shrink-0 items-center" style={{ color }}>
        <Icon name={icon} size={13} />
      </span>
      <span className="truncate">{label}</span>
    </span>
  )
}
