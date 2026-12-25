import type { ComponentProps } from 'react'
import { cn } from './cn'

/** One key. Put several side by side for a combination. */
export function Kbd({ className, ...props }: ComponentProps<'kbd'>) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center border border-border-strong bg-background px-1 font-sans text-xs text-foreground',
        className,
      )}
      {...props}
    />
  )
}
