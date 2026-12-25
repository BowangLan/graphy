import type { ComponentProps } from 'react'
import { Tabs as Base } from '@base-ui/react/tabs'
import { cn } from '../cn'

type Props = Omit<ComponentProps<typeof Base.Panel>, 'className'> & {
  className?: string
}

export function TabPanel({ className, ...props }: Props) {
  return <Base.Panel className={cn('pt-3', className)} {...props} />
}
