import {
  useLayoutEffect,
  useRef,
  type ComponentType,
  type PointerEvent,
} from 'react'
import { cn } from '../components/ui/cn'
import type { MindMapNode, NodeType, Port } from '../graph/model'
import { getEntityTypeConfig, getNodeSpec } from '../graph/node-types'
import * as ops from '../graph/operations'
import { getSelectedNodeIds } from '../graph/state'
import { getNodeColor } from './appearance'
import { AppearancePopover } from './AppearancePopover'
import { getNodeView, type NodeContentProps } from './node-views'
import { useGraph, useRun } from './store'

/**
 * Transparent space around a node. Items are drawn clipped to their box, so
 * this leaves room for ports and the selection outline. It ignores the pointer.
 */
export const NODE_GUTTER = 12

const EMPTY_ENTITY_TYPES: readonly never[] = []

type Props = {
  node: MindMapNode
  /** An edge being dragged would connect to this node. */
  isDropTarget: boolean
  onAddChild: () => void
  onPortPointerDown: (port: Port, event: PointerEvent<HTMLElement>) => void
}

/** A CSS offset for a fraction of the node's size. */
const insideGutter = (fraction: number) =>
  `calc(${NODE_GUTTER}px + ${fraction} * (100% - ${NODE_GUTTER * 2}px))`

/** The frame, icon, ports and editing behavior shared by every node type. */
export function NodeView({
  node,
  isDropTarget,
  onAddChild,
  onPortPointerDown,
}: Props) {
  const { id } = node
  const entityTypes =
    useGraph(({ document }) => document.entityTypes) ?? EMPTY_ENTITY_TYPES
  const entityType = getEntityTypeConfig(entityTypes, node.type)
  const isSelected = useGraph(({ selection }) =>
    getSelectedNodeIds(selection).includes(id),
  )
  /** The only selected node. It takes focus and shows its ports. */
  const isActive = useGraph(({ selection }) => {
    const ids = getSelectedNodeIds(selection)
    return ids.length === 1 && ids[0] === id
  })
  const isEditing = useGraph(({ editing }) => editing?.id === id)
  const isExpanded = isSelected || isEditing
  const run = useRun()
  const { size, ports } = getNodeSpec(node.type, entityTypes)
  const view = getNodeView(node.type)
  // `type` and `data` always match, but TypeScript can't track that here.
  const Content = view.Content as ComponentType<NodeContentProps<NodeType>>
  const color = getNodeColor(node.appearance)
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
      aria-roledescription="graph node"
      aria-label={view.getLabel(node.data as never, entityType)}
      tabIndex={-1}
      className="group relative outline-none"
      style={{
        width: size.width + NODE_GUTTER * 2,
        padding: NODE_GUTTER,
      }}
      onKeyDown={(event) => {
        if (!isEditing || event.nativeEvent.isComposing) return
        if (event.key === 'Escape') {
          event.preventDefault()
          run(ops.cancelEditing(id))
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
          run(ops.stopEditing(id))
        }
      }}
    >
      <div
        className={cn(
          'pointer-events-auto relative flex items-start border border-border-strong bg-surface py-2 transition-colors group-hover:border-muted',
          (isSelected || isDropTarget) &&
            'outline outline-offset-2 outline-foreground',
          isDropTarget && 'bg-hover',
        )}
        style={{
          borderColor: node.appearance.colorMode === 'all' ? color : undefined,
        }}
      >
        {node.appearance.colorMode === 'left' && (
          <span
            className="absolute -inset-y-px -left-px w-1"
            style={{ background: color }}
          />
        )}
        <AppearancePopover
          nodeType={node.type}
          entityTypes={entityTypes}
          appearance={node.appearance}
          onChange={(change) => run(ops.setAppearance(id, change))}
          onTypeChange={(type) => run(ops.setNodeType(id, type))}
          onOpen={() => {
            if (!isSelected) run(ops.selectNodes([id]))
          }}
          nodeRef={ref}
        />
        <div className="min-w-0 flex-1">
          <Content
            data={node.data}
            entityType={entityType}
            isExpanded={isExpanded}
            isEditing={isEditing}
            onChange={(data) => run(ops.setData(id, data))}
            onDone={() => run(ops.stopEditing(id))}
          />
        </div>
      </div>

      {ports.map((port) => (
        <button
          key={port.id}
          type="button"
          tabIndex={-1}
          aria-label={`Connect from ${port.label}`}
          className={cn(
            'pointer-events-auto absolute flex size-6 -translate-1/2 cursor-crosshair touch-none items-center justify-center opacity-0 transition-opacity group-hover:opacity-100',
            isActive && 'opacity-100',
          )}
          style={{
            left: insideGutter(port.position.x),
            top: insideGutter(port.position.y),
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
