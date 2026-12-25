import type { ReactNode } from 'react'
import { Field as Base } from '@base-ui/react/field'
import { cn } from './cn'

type Props = {
  label: ReactNode
  description?: ReactNode
  /** Marks the control as invalid and replaces the description. */
  error?: ReactNode
  disabled?: boolean
  className?: string
  /** One Input, Textarea or Select. */
  children: ReactNode
}

export function Field({
  label,
  description,
  error,
  disabled,
  className,
  children,
}: Props) {
  return (
    <Base.Root
      invalid={Boolean(error)}
      disabled={disabled}
      className={cn('flex flex-col gap-1.5', className)}
    >
      <Base.Label className="w-fit text-base font-medium">{label}</Base.Label>
      {children}
      {error ? (
        <Base.Error match className="text-sm text-danger">
          {error}
        </Base.Error>
      ) : (
        description && (
          <Base.Description className="text-sm text-muted">
            {description}
          </Base.Description>
        )
      )}
    </Base.Root>
  )
}
