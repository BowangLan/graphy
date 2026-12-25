import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { Tooltip as Base } from '@base-ui/react/tooltip'
import { cn } from './cn'
import { popup } from './styles'

/** Shares the open delay between nearby tooltips. Rendered once, in the root. */
export const TooltipProvider = Base.Provider

type Props = {
  /** A visual hint only: icon buttons still need an `aria-label`. */
  label: ReactNode
  side?: ComponentProps<typeof Base.Positioner>['side']
  children: ReactElement
}

export function Tooltip({ label, side = 'top', children }: Props) {
  return (
    <Base.Root>
      <Base.Trigger render={children} />
      <Base.Portal>
        <Base.Positioner side={side} sideOffset={6} className="z-50">
          <Base.Popup className={cn(popup, 'px-1.5 py-0.5 text-xs')}>
            {label}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  )
}
