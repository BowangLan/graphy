import type { ComponentProps } from 'react'
import { Menu as Base } from '@base-ui/react/menu'
import { cn } from '../cn'
import { popupItem } from '../styles'

type Props = Omit<ComponentProps<typeof Base.Item>, 'className'> & {
  className?: string
  variant?: 'default' | 'danger'
  /** Hint shown at the end. It doesn't register the shortcut. */
  shortcut?: string
}

export function MenuItem({
  className,
  variant = 'default',
  shortcut,
  children,
  ...props
}: Props) {
  return (
    <Base.Item
      className={cn(
        popupItem,
        variant === 'danger' &&
          'text-danger data-highlighted:bg-danger/10 data-highlighted:text-danger',
        className,
      )}
      {...props}
    >
      <span className="flex-1">{children}</span>
      {shortcut && <kbd className="font-sans text-xs text-muted">{shortcut}</kbd>}
    </Base.Item>
  )
}
