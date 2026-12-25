import type { ComponentProps } from 'react'
import { Button as Base } from '@base-ui/react/button'
import { cn } from './cn'

const variants = {
  primary:
    'border-foreground bg-foreground text-background hover:border-muted hover:bg-muted focus-visible:outline-offset-2',
  secondary: 'border-border-strong bg-surface text-foreground hover:bg-hover',
  ghost:
    'border-transparent text-muted hover:bg-hover hover:text-foreground data-popup-open:bg-hover data-popup-open:text-foreground',
  danger: 'border-danger/50 bg-surface text-danger hover:bg-danger/10',
}

const sizes = {
  default: 'h-8 px-3',
  small: 'h-7 px-2 text-sm',
  icon: 'size-8',
}

type Props = Omit<ComponentProps<typeof Base>, 'className'> & {
  className?: string
  variant?: keyof typeof variants
  /** Icon buttons need an `aria-label`. */
  size?: keyof typeof sizes
}

export function Button({
  variant = 'secondary',
  size = 'default',
  className,
  ...props
}: Props) {
  return (
    <Base
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 border text-base font-medium whitespace-nowrap transition-colors select-none data-disabled:pointer-events-none data-disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  )
}
