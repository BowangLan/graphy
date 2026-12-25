import { Select as Base } from '@base-ui/react/select'
import { cn } from './cn'
import { CheckIcon, ChevronDownIcon } from './icons'
import { control, popup, popupItem } from './styles'

export type SelectOption<Value extends string> = {
  value: Value
  label: string
  disabled?: boolean
}

type Props<Value extends string> = {
  options: readonly SelectOption<Value>[]
  value?: Value | null
  defaultValue?: Value | null
  onValueChange?: (value: Value) => void
  placeholder?: string
  name?: string
  disabled?: boolean
  className?: string
  /** Required unless the select is inside a Field. */
  'aria-label'?: string
}

export function Select<Value extends string>({
  options,
  onValueChange,
  placeholder = 'Select…',
  className,
  'aria-label': ariaLabel,
  ...props
}: Props<Value>) {
  return (
    <Base.Root<Value>
      items={options}
      onValueChange={(value) => {
        if (value !== null) onValueChange?.(value)
      }}
      {...props}
    >
      <Base.Trigger
        aria-label={ariaLabel}
        className={cn(
          control,
          'flex items-center justify-between gap-1.5 select-none',
          className,
        )}
      >
        <Base.Value
          placeholder={placeholder}
          className="truncate data-placeholder:text-muted"
        />
        <Base.Icon className="shrink-0 text-muted">
          <ChevronDownIcon />
        </Base.Icon>
      </Base.Trigger>
      <Base.Portal>
        <Base.Positioner
          sideOffset={4}
          alignItemWithTrigger={false}
          className="z-50"
        >
          <Base.Popup
            className={cn(
              popup,
              'max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto py-1',
            )}
          >
            <Base.List>
              {options.map((option) => (
                <Base.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className={cn(popupItem, 'data-selected:text-foreground')}
                >
                  <Base.ItemText className="flex-1">
                    {option.label}
                  </Base.ItemText>
                  <Base.ItemIndicator>
                    <CheckIcon />
                  </Base.ItemIndicator>
                </Base.Item>
              ))}
            </Base.List>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  )
}
