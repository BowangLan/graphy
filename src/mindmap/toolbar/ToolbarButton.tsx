import type { ComponentProps } from 'react'
import { Button } from '../../components/ui/button'
import { cn } from '../../components/ui/cn'

type Props = ComponentProps<typeof Button> & { active?: boolean }

export function ToolbarButton({ active, className, onMouseDown, ...props }: Props) {
  return (
    <Button
      variant="ghost"
      onMouseDown={(event) => {
        event.preventDefault()
        onMouseDown?.(event)
      }}
      className={cn(
        'border-border bg-surface px-2.5 text-sm',
        active && 'border-border-strong bg-hover text-foreground',
        className,
      )}
      {...props}
    />
  )
}
