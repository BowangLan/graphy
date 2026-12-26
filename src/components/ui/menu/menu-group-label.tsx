import type { ComponentProps } from 'react'
import { Menu as Base } from '@base-ui/react/menu'
import { cn } from '../cn'

type Props = Omit<ComponentProps<typeof Base.GroupLabel>, 'className'> & {
  className?: string
}

export function MenuGroupLabel({ className, ...props }: Props) {
  return (
    <Base.GroupLabel
      className={cn(
        'px-2.5 py-1 text-xs font-medium text-muted select-none',
        className,
      )}
      {...props}
    />
  )
}
