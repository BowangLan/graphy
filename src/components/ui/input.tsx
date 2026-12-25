import type { ComponentProps } from 'react'
import { Input as Base } from '@base-ui/react/input'
import { cn } from './cn'
import { control } from './styles'

type Props = Omit<ComponentProps<typeof Base>, 'className'> & {
  className?: string
}

export function Input({ className, ...props }: Props) {
  return <Base className={cn(control, className)} {...props} />
}
