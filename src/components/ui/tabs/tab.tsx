import type { ComponentProps } from 'react'
import { Tabs as Base } from '@base-ui/react/tabs'
import { cn } from '../cn'

type Props = Omit<ComponentProps<typeof Base.Tab>, 'className'> & {
  className?: string
}

export function Tab({ className, ...props }: Props) {
  return (
    <Base.Tab
      className={cn(
        '-mb-px h-8 border-b border-transparent px-1 text-base text-muted transition-colors select-none hover:text-foreground data-active:border-foreground data-active:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}
