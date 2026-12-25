import type { ComponentProps } from 'react'
import { Tabs as Base } from '@base-ui/react/tabs'
import { cn } from '../cn'

type Props = Omit<ComponentProps<typeof Base.List>, 'className'> & {
  className?: string
}

export function TabsList({ className, ...props }: Props) {
  return (
    <Base.List
      className={cn('flex gap-3 border-b border-border', className)}
      {...props}
    />
  )
}
