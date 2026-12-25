import type { ComponentProps, ReactNode } from 'react'
import { Popover as Base } from '@base-ui/react/popover'
import { cn } from './cn'
import { popup } from './styles'

export const Popover = Base.Root
/** Pass a Button as `render`. */
export const PopoverTrigger = Base.Trigger
export const PopoverClose = Base.Close

type Props = Pick<
  ComponentProps<typeof Base.Positioner>,
  'side' | 'align' | 'sideOffset'
> & {
  title?: ReactNode
  /** Where focus goes on close. Defaults to the trigger. */
  finalFocus?: ComponentProps<typeof Base.Popup>['finalFocus']
  className?: string
  children: ReactNode
}

export function PopoverContent({
  title,
  finalFocus,
  className,
  children,
  sideOffset = 4,
  ...position
}: Props) {
  return (
    <Base.Portal>
      <Base.Positioner sideOffset={sideOffset} className="z-50" {...position}>
        <Base.Popup
          finalFocus={finalFocus}
          className={cn(popup, 'flex w-64 flex-col gap-3 p-3', className)}
        >
          {title && <Base.Title className="font-medium">{title}</Base.Title>}
          {children}
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  )
}
