import type { ComponentProps, ReactNode } from 'react'
import { Menu as Base } from '@base-ui/react/menu'
import { cn } from '../cn'
import { popup } from '../styles'

type Props = Pick<
  ComponentProps<typeof Base.Positioner>,
  'side' | 'align' | 'sideOffset' | 'alignOffset' | 'anchor' | 'collisionPadding'
> & {
  /** Where focus goes on close. Defaults to the trigger. */
  finalFocus?: ComponentProps<typeof Base.Popup>['finalFocus']
  className?: string
  children: ReactNode
}

export function MenuContent({
  finalFocus,
  className,
  children,
  align = 'start',
  sideOffset = 4,
  collisionPadding = 8,
  ...position
}: Props) {
  return (
    <Base.Portal>
      <Base.Positioner
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className="z-50"
        {...position}
      >
        <Base.Popup
          finalFocus={finalFocus}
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
