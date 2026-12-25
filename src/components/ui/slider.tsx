import type { ReactNode } from 'react'
import { Slider as Base } from '@base-ui/react/slider'
import { cn } from './cn'

type Props = {
  label: ReactNode
  value?: number
  defaultValue?: number
  onValueChange?: (value: number) => void
  min?: number
  max?: number
  step?: number
  name?: string
  disabled?: boolean
  className?: string
}

export function Slider({ label, onValueChange, className, ...props }: Props) {
  return (
    <Base.Root<number>
      onValueChange={(value) => onValueChange?.(value)}
      className={cn('text-base data-disabled:opacity-50', className)}
      {...props}
    >
      <div className="flex justify-between">
        <Base.Label className="font-medium">{label}</Base.Label>
        <Base.Value className="text-muted tabular-nums" />
      </div>
      <Base.Control
        data-canvas-interactive=""
        className="flex h-6 touch-none items-center select-none data-disabled:pointer-events-none"
      >
        <Base.Track className="h-0.5 w-full bg-border-strong">
          <Base.Indicator className="bg-foreground" />
          <Base.Thumb className="size-3.5 border border-foreground bg-background transition-colors hover:bg-hover has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground" />
        </Base.Track>
      </Base.Control>
    </Base.Root>
  )
}
