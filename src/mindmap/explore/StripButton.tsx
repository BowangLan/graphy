import type { ComponentProps } from 'react'
import { Button } from '../../components/ui/button'
import { cn } from '../../components/ui/cn'

/** Keep keyboard focus on the map when clicking a floating action. */
export function StripButton({
  active,
  className,
  onMouseDown,
  ...props
}: ComponentProps<typeof Button> & { active?: boolean }) {
  return (
    <Button
      variant="ghost"
      size="small"
      onMouseDown={(event) => {
        event.preventDefault()
        onMouseDown?.(event)
      }}
      className={cn('h-8 border-0 px-2 text-xs', active && 'bg-hover text-foreground', className)}
      {...props}
    />
  )
}
