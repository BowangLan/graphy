import {
  useLayoutEffect,
  useRef,
  type ComponentType,
  type PointerEvent,
} from 'react'
import { cn } from '../components/ui/cn'
import { getNodeSpec, type NodeContentProps } from './node-types'
import type { MindMapNode, NodeData, NodeType, Port } from './types'

/**
 * Transparent space on each side of a node. Items are drawn clipped to their
 * box, so this leaves room for ports that straddle the border.
 */
export const PORT_GUTTER = 12

type Props = {
  node: MindMapNode
  isSelected: boolean
  /** The only selected node. It takes focus and shows its ports. */
  isActive: boolean
  isEditing: boolean
  /** An edge being dragged would connect to this node. */
  isDropTarget: boolean
  onChange: (data: NodeData) => void
  onStopEditing: () => void
  /** Stops editing and restores the data from before. */
  onCancelEditing: () => void
  onAddChild: () => void
  onPortPointerDown: (port: Port, event: PointerEvent<HTMLElement>) => void
}

/** The frame, ports and editing behavior shared by every node type. */
export function NodeView({
  node,
  isSelected,
  isActive,
  isEditing,
  isDropTarget,
  onChange,
  onStopEditing,
  onCancelEditing,
  onAddChild,
  onPortPointerDown,
}: Props) {
  const spec = getNodeSpec(node.type)
  // `type` and `data` always match, but TypeScript can't track that here.
  const Content = spec.Content as ComponentType<NodeContentProps<NodeType>>
  const ref = useRef<HTMLDivElement>(null)

  // Focus follows a single selection, unless the user is in a control elsewhere.
  useLayoutEffect(() => {
    const active = document.activeElement
    const isFree =
      !active || active === document.body || active.closest('canvas')
    if (isActive && !isEditing && isFree) {
      ref.current?.focus({ preventScroll: true })
    }
  }, [isActive, isEditing])

  return (
    <div
      ref={ref}
      role="group"
      aria-roledescription="mind map node"
      aria-label={spec.getLabel(node.data)}
      tabIndex={-1}
      className="group relative outline-none"
      style={{
        width: spec.size.width + PORT_GUTTER * 2,
        paddingInline: PORT_GUTTER,
      }}
      onKeyDown={(event) => {
        if (!isEditing || event.nativeEvent.isComposing) return
        if (event.key === 'Escape') {
          event.preventDefault()
          onCancelEditing()
        } else if (event.key === 'Tab' && !event.shiftKey) {
          event.preventDefault()
          onAddChild()
        }
      }}
      onBlur={(event) => {
        // Keep editing when only the window lost focus.
        if (
          document.hasFocus() &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          onStopEditing()
        }
      }}
    >
      <div
        className={cn(
          'border border-border-strong bg-surface transition-colors group-hover:border-muted',
          (isSelected || isDropTarget) &&
            'border-foreground group-hover:border-foreground',
          isDropTarget && 'bg-hover',
        )}
      >
        <Content
          data={node.data}
          isEditing={isEditing}
          onChange={onChange}
          onDone={onStopEditing}
        />
      </div>

      {spec.ports.map((port) => (
        <button
          key={port.id}
          type="button"
          tabIndex={-1}
          aria-label={`Connect from ${port.label}`}
          className={cn(
            'absolute flex size-6 -translate-1/2 cursor-crosshair touch-none items-center justify-center opacity-0 transition-opacity group-hover:opacity-100',
            isActive && 'opacity-100',
          )}
          style={{
            left: `calc(${PORT_GUTTER}px + ${port.position.x} * (100% - ${PORT_GUTTER * 2}px))`,
            top: `${port.position.y * 100}%`,
          }}
          // Keep focus, and so the keyboard, on the node.
          onMouseDown={(event) => event.preventDefault()}
          onPointerDown={(event) => onPortPointerDown(port, event)}
        >
          <span className="size-2 border border-foreground bg-background" />
        </button>
      ))}
    </div>
  )
}
