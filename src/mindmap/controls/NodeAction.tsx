import type { ComponentProps } from 'react'
import { cn } from '../../components/ui/cn'
import { Kbd } from '../../components/ui/kbd'
import { Tooltip } from '../../components/ui/tooltip'

const BAR_BUTTON_CLASS =
  'relative flex size-8 shrink-0 items-center justify-center text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:text-foreground'

type Props = ComponentProps<'button'> & { label: string; shortcut?: string }

export function NodeAction({ label, shortcut, ...props }: Props) {
  const active = props['aria-pressed'] || props['aria-expanded']
  return (
    <Tooltip
      label={
        shortcut ? (
          <span className="flex items-center gap-1.5">
            <span>{label}</span>
            <Kbd>{shortcut}</Kbd>
          </span>
        ) : (
          label
        )
      }
    >
      <button
        type="button"
        aria-label={label}
        onMouseDown={(event) => event.preventDefault()}
        className={cn(BAR_BUTTON_CLASS, active && 'bg-hover text-foreground')}
        {...props}
      />
    </Tooltip>
  )
}
