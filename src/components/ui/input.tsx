import type { ComponentProps } from 'react'
import { Field } from '@base-ui/react/field'
import { Input as Base } from '@base-ui/react/input'
import { cn } from './cn'
import { control } from './styles'

type InputProps = Omit<ComponentProps<typeof Base>, 'className'> & {
  className?: string
}

export function Input({ className, ...props }: InputProps) {
  return <Base className={cn(control, className)} {...props} />
}

type TextareaProps = Omit<ComponentProps<'textarea'>, 'defaultValue'> & {
  defaultValue?: string
}

export function Textarea({
  className,
  defaultValue,
  value,
  ...props
}: TextareaProps) {
  return (
    <Field.Control
      value={value}
      defaultValue={defaultValue}
      className={cn(control, 'h-auto min-h-20 py-1.5', className)}
      render={<textarea {...props} />}
    />
  )
}
