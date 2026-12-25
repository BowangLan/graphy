import type { ComponentProps, ReactNode } from 'react'
import { Checkbox as Base } from '@base-ui/react/checkbox'
import { cn } from './cn'
import { CheckIcon, MinusIcon } from './icons'
import { toggle, toggleLabel } from './styles'

type Props = Omit<ComponentProps<typeof Base.Root>, 'className'> & {
  label: ReactNode
  className?: string
}

export function Checkbox({ label, className, ...props }: Props) {
  return (
    <label className={cn(toggleLabel, className)}>
      <Base.Root
        className={cn(
          toggle,
          'flex size-3.5 items-center justify-center text-background data-indeterminate:border-foreground data-indeterminate:bg-foreground',
        )}
        {...props}
      >
        <Base.Indicator>
          {props.indeterminate ? (
            <MinusIcon width={10} height={10} />
          ) : (
            <CheckIcon width={10} height={10} />
          )}
        </Base.Indicator>
      </Base.Root>
      {label}
    </label>
  )
}
