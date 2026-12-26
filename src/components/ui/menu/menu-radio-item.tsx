import type { ComponentProps } from 'react'
import { Menu as Base } from '@base-ui/react/menu'
import { cn } from '../cn'
import { CheckIcon } from '../icons'
import { popupItem } from '../styles'

type Props = Omit<ComponentProps<typeof Base.RadioItem>, 'className'> & {
  className?: string
}

export function MenuRadioItem({ className, children, ...props }: Props) {
  return (
    <Base.RadioItem className={cn(popupItem, className)} {...props}>
      <span className="inline-flex size-3.5 shrink-0 items-center justify-center text-foreground">
        <Base.RadioItemIndicator>
          <CheckIcon width={12} height={12} />
        </Base.RadioItemIndicator>
      </span>
      <span className="flex-1">{children}</span>
    </Base.RadioItem>
  )
}
