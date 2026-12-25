import type { ComponentProps, ReactNode } from 'react'
import { Menu as Base } from '@base-ui/react/menu'
import { cn } from '../cn'
import { popup } from '../styles'

type Props = Pick<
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
}: Props) {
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
            'max-h-(--available-height) min-w-44 overflow-y-auto py-1',
            className,
          )}
        >
          {children}
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  )
}
