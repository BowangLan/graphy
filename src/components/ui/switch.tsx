import type { ComponentProps, ReactNode } from 'react'
import { Switch as Base } from '@base-ui/react/switch'
import { cn } from './cn'
import { toggle, toggleLabel } from './styles'

type Props = Omit<ComponentProps<typeof Base.Root>, 'className'> & {
  label: ReactNode
  className?: string
}

export function Switch({ label, className, ...props }: Props) {
  return (
    <label className={cn(toggleLabel, className)}>
      <Base.Root
        className={cn(toggle, 'flex h-5 w-9 items-center p-0.5')}
        {...props}
      >
        <Base.Thumb className="size-3.5 bg-muted transition-[translate,background-color] duration-150 data-checked:translate-x-4 data-checked:bg-background motion-reduce:transition-none" />
      </Base.Root>
      {label}
    </label>
  )
}
