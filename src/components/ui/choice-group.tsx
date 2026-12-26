import { useId, type ReactNode } from 'react'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup as Base } from '@base-ui/react/radio-group'
import { cn } from './cn'

type Props<Value extends string> = {
  label: ReactNode
  options: readonly {
    value: Value
    /** Accessible name, and the tooltip when `content` isn't text. */
    label: string
    content?: ReactNode
    disabled?: boolean
  }[]
  /** Null when nothing is chosen. */
  value: Value | null
  onValueChange: (value: Value) => void
  /** Lays out the options, such as `grid grid-cols-8`. */
  className?: string
  optionClassName?: string
}

/** A single choice shown as a row or grid of buttons. */
export function ChoiceGroup<Value extends string>({
  label,
  options,
  value,
  onValueChange,
  className,
  optionClassName,
}: Props<Value>) {
  const labelId = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-base font-medium">
        {label}
      </span>
      <Base<Value | null>
        aria-labelledby={labelId}
        value={value}
        onValueChange={(next) => {
          if (next !== null) onValueChange(next)
        }}
        className={className}
      >
        {options.map((option) => (
          <Radio.Root
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            aria-label={option.label}
            title={option.content ? option.label : undefined}
            className={cn(
              'flex h-7 cursor-default items-center justify-center border border-transparent text-sm text-muted transition-colors select-none hover:bg-hover hover:text-foreground data-checked:border-foreground data-checked:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50',
              optionClassName,
            )}
          >
            {option.content ?? option.label}
          </Radio.Root>
        ))}
      </Base>
    </div>
  )
}
