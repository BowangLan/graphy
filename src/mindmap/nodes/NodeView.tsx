import {
  memo,
  useCallback,
  useLayoutEffect,
  useRef,
  type ComponentType,
  type FocusEvent,
  type KeyboardEvent,
} from 'react'
import { cn } from '../../components/ui/cn'
import type { NodeAppearance, NodeData, NodeType } from '../../graph/model'
import { getEntityTypeConfig, getNodeSpec } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { getSelectedNodeIds } from '../../graph/state'
import { AppearancePopover } from '../appearance/AppearancePopover'
import { getNodeColor } from '../appearance/colors'
import { useSettings } from '../state/settings'
import {
  useEntityTypes,
  useGraph,
  useMindMapStore,
  useRun,
} from '../state/store'
import { NODE_GUTTER } from './gutter'
import { getNodeView, type NodeContentProps } from './node-views'
import { NodePort, type PortPointerHandler } from './NodePort'

/**
 * Takes the parts of a node rather than the node itself, which is a new object
 * each time it moves. That way dragging a node doesn't re-render it.
 */
type Props = {
  id: string
  type: NodeType
  data: NodeData
  appearance: NodeAppearance
  /** An edge being dragged would connect to this node. */
  isDropTarget: boolean
  onAddChild: (nodeId: string) => void
  onPortPointerDown: PortPointerHandler
}

/** The frame, icon, ports and editing behavior shared by every node type. */
export const NodeView = memo(function NodeView({
  id,
  type,
  data,
  appearance,
  isDropTarget,
  onAddChild,
  onPortPointerDown,
}: Props) {
  const store = useMindMapStore()
  const run = useRun()
  const entityTypes = useEntityTypes()
  const isSelected = useGraph(({ selection }) =>
    getSelectedNodeIds(selection).includes(id),
  )
  /** The only selected node. It takes focus and shows its ports. */
  const isActive = useGraph(({ selection }) => {
    const ids = getSelectedNodeIds(selection)
    return ids.length === 1 && ids[0] === id
  })
  const isEditing = useGraph(({ editing }) => editing?.id === id)
  const expandOnFocus = useSettings(
    (settings) =>
      settings.focusBehavior === 'relayout' && settings.focusExpandNode,
  )
  const ref = useRef<HTMLDivElement>(null)

  const entityType = getEntityTypeConfig(entityTypes, type)
  const { size, ports } = getNodeSpec(type, entityTypes)
  const view = getNodeView(type)
  // `type` and `data` always match, but TypeScript can't track that here.
  const Content = view.Content as ComponentType<NodeContentProps<NodeType>>
  const color = getNodeColor(appearance)

  // Focus follows a single selection, unless the user is in a control elsewhere.
  useLayoutEffect(() => {
    const active = document.activeElement
    const isFree =
      !active || active === document.body || active.closest('canvas')
    if (isActive && !isEditing && isFree) {
      ref.current?.focus({ preventScroll: true })
    }
  }, [isActive, isEditing])

  const changeAppearance = useCallback(
    (change: Partial<NodeAppearance>) => run(ops.setAppearance(id, change)),
    [run, id],
  )
  const changeType = useCallback(
    (next: NodeType) => run(ops.setNodeType(id, next)),
    [run, id],
  )
  const changeData = useCallback(
    (next: NodeData) => run(ops.setData(id, next)),
    [run, id],
  )
  const stopEditing = useCallback(() => run(ops.stopEditing(id)), [run, id])
  const selectIfNeeded = useCallback(() => {
    const { selection } = store.getState().graph
    if (!getSelectedNodeIds(selection).includes(id)) run(ops.selectNodes([id]))
  }, [store, run, id])

  const onKeyDown = (event: KeyboardEvent) => {
    if (!isEditing || event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      run(ops.cancelEditing(id))
    } else if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault()
      onAddChild(id)
    }
  }

  const onBlur = (event: FocusEvent) => {
    // Keep editing when only the window lost focus.
    if (
      document.hasFocus() &&
      !event.currentTarget.contains(event.relatedTarget)
    ) {
      stopEditing()
    }
  }

  return (
    <div
      ref={ref}
      role="group"
      aria-roledescription="graph node"
      aria-label={view.getLabel(data as never, entityType)}
      tabIndex={-1}
      className="group relative outline-none"
      style={{ width: size.width + NODE_GUTTER * 2, padding: NODE_GUTTER }}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
    >
      <div
        className={cn(
          'pointer-events-auto relative flex items-start border border-border-strong bg-surface py-2 transition-colors group-hover:border-muted',
          (isSelected || isDropTarget) &&
            'outline outline-offset-2 outline-foreground',
          isDropTarget && 'bg-hover',
        )}
        style={{
          borderColor: appearance.colorMode === 'all' ? color : undefined,
        }}
      >
        {appearance.colorMode === 'left' && (
          <span
            className="absolute -inset-y-px -left-px w-1"
            style={{ background: color }}
          />
        )}
        <AppearancePopover
          nodeType={type}
          entityTypes={entityTypes}
          appearance={appearance}
          onChange={changeAppearance}
          onTypeChange={changeType}
          onOpen={selectIfNeeded}
          nodeRef={ref}
        />
        <div className="min-w-0 flex-1">
          <Content
            data={data}
            entityType={entityType}
            isEditing={isEditing}
            isExpanded={isActive && expandOnFocus}
            onChange={changeData}
            onDone={stopEditing}
          />
        </div>
      </div>

      {ports.map((port) => (
        <NodePort
          key={port.id}
          nodeId={id}
          port={port}
          isVisible={isActive}
          onPointerDown={onPortPointerDown}
        />
      ))}
    </div>
  )
})
