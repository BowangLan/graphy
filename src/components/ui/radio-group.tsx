import { useId, type ReactNode } from 'react'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup as Base } from '@base-ui/react/radio-group'
import { cn } from './cn'
import { toggle, toggleLabel } from './styles'

type Props<Value extends string> = {
  label: ReactNode
  options: readonly { value: Value; label: ReactNode; disabled?: boolean }[]
  value?: Value
  defaultValue?: Value
  onValueChange?: (value: Value) => void
  name?: string
  disabled?: boolean
  className?: string
}

export function RadioGroup<Value extends string>({
  label,
  options,
  onValueChange,
  className,
  ...props
}: Props<Value>) {
  const labelId = useId()
  return (
    <Base<Value>
      aria-labelledby={labelId}
      onValueChange={(value) => onValueChange?.(value)}
      className={cn('flex flex-col gap-1.5', className)}
      {...props}
    >
      <span id={labelId} className="text-base font-medium">
        {label}
      </span>
      {options.map((option) => (
        <label key={option.value} className={toggleLabel}>
          <Radio.Root
            value={option.value}
            disabled={option.disabled}
            className={cn(
              toggle,
              'flex size-3.5 items-center justify-center data-checked:bg-background',
            )}
          >
            <Radio.Indicator className="size-1.5 bg-foreground" />
          </Radio.Root>
          {option.label}
        </label>
      ))}
    </Base>
  )
}
