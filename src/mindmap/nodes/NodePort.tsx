import { memo, type PointerEvent } from 'react'
import { cn } from '../../components/ui/cn'
import type { Port } from '../../graph/model'
import { insideGutter } from './gutter'

export type PortPointerHandler = (
  nodeId: string,
  port: Port,
  event: PointerEvent<HTMLElement>,
) => void

type Props = {
  nodeId: string
  port: Port
  /** Otherwise it shows only on hover. */
  isVisible: boolean
  onPointerDown: PortPointerHandler
}

export const NodePort = memo(function NodePort({
  nodeId,
  port,
  isVisible,
  onPointerDown,
}: Props) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`Connect from ${port.label}`}
      className={cn(
        'pointer-events-auto absolute flex size-6 -translate-1/2 cursor-crosshair touch-none items-center justify-center opacity-0 transition-opacity group-hover:opacity-100',
        isVisible && 'opacity-100',
      )}
      style={{
        left: insideGutter(port.position.x),
        top: insideGutter(port.position.y),
      }}
      // Keep focus, and so the keyboard, on the node.
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={(event) => onPointerDown(nodeId, port, event)}
    >
      <span className="size-2 border border-foreground bg-background" />
    </button>
  )
})
