import type { ComponentProps } from 'react'
import { Menu as Base } from '@base-ui/react/menu'
import { cn } from '../cn'
import { CheckIcon } from '../icons'
import { popupItem } from '../styles'

type Props = Omit<ComponentProps<typeof Base.CheckboxItem>, 'className'> & {
  className?: string
  shortcut?: string
}

export function MenuCheckboxItem({
  className,
  shortcut,
  children,
  ...props
}: Props) {
  return (
    <Base.CheckboxItem className={cn(popupItem, className)} {...props}>
      <span className="inline-flex size-3.5 shrink-0 items-center justify-center text-foreground">
        <Base.CheckboxItemIndicator>
          <CheckIcon width={12} height={12} />
        </Base.CheckboxItemIndicator>
      </span>
      <span className="flex-1">{children}</span>
      {shortcut && <kbd className="font-sans text-xs text-muted">{shortcut}</kbd>}
    </Base.CheckboxItem>
  )
}
