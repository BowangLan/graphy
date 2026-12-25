import type { ComponentProps, ReactNode } from 'react'
import { Menu as Base } from '@base-ui/react/menu'
import { cn } from './cn'
import { popup, popupItem } from './styles'

export const Menu = Base.Root
/** Pass a Button as `render`. */
export const MenuTrigger = Base.Trigger

type ContentProps = Pick<
  ComponentProps<typeof Base.Positioner>,
  'side' | 'align' | 'sideOffset'
> & {
  className?: string
  children: ReactNode
}

export function MenuContent({
  className,
  children,
  align = 'start',
  sideOffset = 4,
  ...position
}: ContentProps) {
  return (
    <Base.Portal>
      <Base.Positioner
        align={align}
        sideOffset={sideOffset}
        className="z-50"
        {...position}
      >
        <Base.Popup
          className={cn(
            popup,
            'max-h-(--available-height) min-w-48 overflow-y-auto py-1',
            className,
          )}
        >
          {children}
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  )
}

type ItemProps = Omit<ComponentProps<typeof Base.Item>, 'className'> & {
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
}: ItemProps) {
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

export function MenuSeparator() {
  return <Base.Separator className="my-1 h-px bg-border" />
}
