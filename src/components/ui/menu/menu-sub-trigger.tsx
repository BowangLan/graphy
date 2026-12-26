import type { ComponentProps } from 'react'
import { Menu as Base } from '@base-ui/react/menu'
import { cn } from '../cn'
import { ChevronRightIcon } from '../icons'
import { popupItem } from '../styles'

type Props = Omit<ComponentProps<typeof Base.SubmenuTrigger>, 'className'> & {
  className?: string
}

export function MenuSubTrigger({ className, children, ...props }: Props) {
  return (
    <Base.SubmenuTrigger
      className={cn(
        popupItem,
        'data-popup-open:bg-hover data-popup-open:text-foreground',
        className,
      )}
      {...props}
    >
      <span className="flex-1">{children}</span>
      <ChevronRightIcon width={12} height={12} className="shrink-0 text-muted" />
    </Base.SubmenuTrigger>
  )
}
