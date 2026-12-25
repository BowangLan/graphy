import type { ReactNode } from 'react'
import { Button } from '../components/ui/button'
import { Tooltip } from '../components/ui/tooltip'

/** An icon button for the canvas toolbar. */
export function ToolbarButton({
  label,
  className,
  onClick,
  children,
}: {
  label: string
  className?: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip label={label}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        className={className}
        // Keep mouse clicks from taking focus, so canvas keys still work.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClick}
      >
        {children}
      </Button>
    </Tooltip>
  )
}
