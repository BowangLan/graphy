import type { ComponentProps } from 'react'
import { Field } from '@base-ui/react/field'
import { cn } from './cn'
import { control } from './styles'

type Props = Omit<ComponentProps<'textarea'>, 'defaultValue'> & {
  defaultValue?: string
}

export function Textarea({
  className,
  defaultValue,
  value,
  ...props
}: Props) {
  return (
    <Field.Control
      value={value}
      defaultValue={defaultValue}
      className={cn(control, 'h-auto min-h-20 py-1.5', className)}
      render={<textarea {...props} />}
    />
  )
}
