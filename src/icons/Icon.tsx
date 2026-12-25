import { iconLibrary } from './library'
import type { IconName } from './names'

type Props = {
  name: IconName
  /** Pixels. Defaults to the size of the surrounding text. */
  size?: number
}

/** Decorative: label the control around it. */
export function Icon({ name, size }: Props) {
  const Drawing = iconLibrary[name]
  return (
    <Drawing
      width={size ?? '1em'}
      height={size ?? '1em'}
      strokeWidth={1.5}
      aria-hidden={true}
    />
  )
}
