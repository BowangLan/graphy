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
import {
  isEntityNodeType,
  type NodeAppearance,
  type NodeData,
  type NodeType,
} from '../../graph/model'
import { getEntityTypeConfig, getNodeSpec } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { getFocusedNodeId, getSelectedNodeIds } from '../../graph/state'
import { AppearancePopover } from '../appearance/AppearancePopover'
import { getNodeColor } from '../appearance/colors'
import { useExploreStore } from '../state/explore'
import { useSettings } from '../state/settings'
import {
  useEntityTypes,
  useGraph,
  useMindMapStore,
  useRun,
} from '../state/store'
import type {
  CompareDiffKey,
  RowAnchorsChangeHandler,
  SheetRowColumn,
} from './entity/types'
import { NODE_GUTTER } from './gutter'
import { getNodeView, type NodeContentProps } from './node-views'
import { NodePort, type PortPointerHandler } from './NodePort'

const UNFOLDED_CARD_WIDTH = 340
const DEFAULT_SHEET_ROW_WIDTH = 560
const COMPARE_CARD_WIDTH = 248
const PIVOT_TILE_WIDTH = 148

/**
 * Takes the parts of a node rather than the node itself, which is a new object
 * each time it moves. That way dragging a node doesn't re-render it.
 */
export type NodeViewProps = {
  id: string
  type: NodeType
  data: NodeData
  appearance: NodeAppearance
  /** An edge being dragged would connect to this node. */
  isDropTarget: boolean
  onAddChild: (nodeId: string) => void
  onPortPointerDown: PortPointerHandler
  /** Renders as a Telescope Pull proxy card with dashed frame and Jump / Dismiss actions. */
  isProxy?: boolean
  /** Floating connected satellite node projected beside a single selected node. */
  satelliteRole?: 'incoming' | 'outgoing' | 'walked'
  satelliteVerb?: string
  onOpenInGraph?: (nodeId: string) => void
  onReturnFromWalk?: () => void
  onDismissProxy?: (realId: string) => void
  onJumpToNode?: (nodeId: string) => void
  onNeighborClick?: (neighborId: string) => void
  onRowAnchorsChange?: RowAnchorsChangeHandler
  sheetColumns?: readonly SheetRowColumn[]
  compareKeys?: readonly CompareDiffKey[]
  customWidth?: number
  /** A column header in a relationship Matrix. */
  isPivotHeaderTile?: boolean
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
  isProxy,
  satelliteRole,
  satelliteVerb,
  onOpenInGraph,
  onReturnFromWalk,
  onDismissProxy,
  onJumpToNode,
  onNeighborClick,
  onRowAnchorsChange,
  sheetColumns,
  compareKeys,
  customWidth,
  isPivotHeaderTile = false,
}: NodeViewProps) {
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
  const focusOnSelect = useSettings(
    (settings) => settings.focusBehavior === 'relayout',
  )
  /** The node the focus layout centers on. */
  const isLayoutFocused = useGraph(
    ({ selection }) => getFocusedNodeId(selection, focusOnSelect) === id,
  )
  const isEditing = useGraph(({ editing }) => editing?.id === id)
  const expandOnFocus = useSettings((settings) => settings.focusExpandNode)

  // Narrow explore store slices so unrelated mode updates never re-render this node.
  const isUnfolded = useExploreStore((state) => state.unfoldedNodeId === id)
  const isSheetRow = sheetColumns !== undefined
  const isCompareCard = useExploreStore(
    (state) =>
      state.activeMode?.kind === 'compare' &&
      state.activeMode.nodeIds.includes(id),
  )

  const ref = useRef<HTMLDivElement>(null)

  const isEntity = isEntityNodeType(type)
  const entityType = getEntityTypeConfig(entityTypes, type)
  const { size, ports } = getNodeSpec(type, entityTypes)
  const view = getNodeView(type)
  // `type` and `data` always match, but TypeScript can't track that here.
  const Content = view.Content as ComponentType<NodeContentProps<NodeType>>
  const color = getNodeColor(appearance)

  const isFullBleedCard =
    isEntity && !isEditing && (isUnfolded || isSheetRow || isCompareCard)

  const resolvedWidth = (() => {
    if (customWidth !== undefined) return customWidth
    if (isEntity && !isEditing) {
      if (isUnfolded) return UNFOLDED_CARD_WIDTH
      if (isSheetRow) {
        if (sheetColumns && sheetColumns.length > 0) {
          return sheetColumns.reduce((sum, col) => sum + col.width, 0)
        }
        return DEFAULT_SHEET_ROW_WIDTH
      }
      if (isCompareCard) return COMPARE_CARD_WIDTH
      if (isPivotHeaderTile) return PIVOT_TILE_WIDTH
    }
    return size.width
  })()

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

  const handleJump = useCallback(() => {
    if (onJumpToNode) {
      onJumpToNode(id)
      return
    }
    run(ops.selectNodes([id]))
  }, [onJumpToNode, run, id])

  const handleOpenGraph = useCallback(() => {
    onOpenInGraph?.(id)
  }, [onOpenInGraph, id])

  const isSatellite = satelliteRole !== undefined
  const satelliteBadge =
    satelliteRole === 'walked'
      ? 'Connected'
      : satelliteRole === 'incoming'
        ? satelliteVerb
          ? `← ${satelliteVerb}`
          : '← Incoming'
        : satelliteVerb
          ? `${satelliteVerb} →`
          : 'Outgoing →'

  const handleDismiss = useCallback(() => {
    if (onDismissProxy) {
      onDismissProxy(id)
      return
    }
    useExploreStore.getState().dismissProxy(id)
  }, [onDismissProxy, id])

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

  const appearanceControl = (
    <AppearancePopover
      nodeType={type}
      entityTypes={entityTypes}
      appearance={appearance}
      onChange={changeAppearance}
      onTypeChange={changeType}
      onOpen={selectIfNeeded}
      nodeRef={ref}
    />
  )

  return (
    <div
      ref={ref}
      role="group"
      aria-roledescription="graph node"
      aria-label={view.getLabel(data as never, entityType)}
      tabIndex={-1}
      className="group relative outline-none"
      style={{ width: resolvedWidth + NODE_GUTTER * 2, padding: NODE_GUTTER }}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
    >
      <div
        data-node-frame=""
        className={cn(
          'pointer-events-auto relative border bg-surface transition-colors',
          isProxy || isSatellite
            ? 'border-dashed border-border-strong'
            : 'border-border-strong group-hover:border-muted',
          (isSelected || isDropTarget) &&
            'outline outline-offset-2 outline-foreground',
          isDropTarget && 'bg-hover',
        )}
        style={{
          borderColor:
            !isProxy && !isSatellite && appearance.colorMode === 'all'
              ? color
              : undefined,
        }}
      >
        {appearance.colorMode === 'left' && (
          <span
            className="absolute -inset-y-px -left-px w-1"
            style={{ background: color }}
          />
        )}

        {isSatellite && !isProxy && (
          <div
            data-canvas-interactive=""
            className="flex items-center justify-between gap-2 border-b border-dashed border-border px-2 py-0.5 text-xs text-muted"
          >
            <span className="truncate font-medium tracking-wider uppercase">
              {satelliteBadge}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {satelliteRole === 'walked' && onReturnFromWalk && (
                <button
                  type="button"
                  aria-label="Return"
                  onClick={onReturnFromWalk}
                  className="px-1.5 py-0.5 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-foreground"
                >
                  Return
                </button>
              )}
              {onOpenInGraph && (
                <button
                  type="button"
                  aria-label="Open in Graph"
                  onClick={handleOpenGraph}
                  className="px-1.5 py-0.5 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-foreground"
                >
                  Graph
                </button>
              )}
            </div>
          </div>
        )}

        {isProxy && (
          <div
            data-canvas-interactive=""
            className="flex items-center justify-between gap-2 border-b border-dashed border-border px-2 py-0.5 text-xs text-muted"
          >
            <span className="font-medium tracking-wider uppercase">Proxy</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Jump"
                onClick={handleJump}
                className="px-1.5 py-0.5 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-foreground"
              >
                Jump
              </button>
              <button
                type="button"
                aria-label="Dismiss"
                onClick={handleDismiss}
                className="px-1.5 py-0.5 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-foreground"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {isFullBleedCard ? (
          <Content
            id={id}
            type={type}
            data={data}
            entityType={entityType}
            isEditing={isEditing}
            isExpanded={isLayoutFocused && expandOnFocus}
            isUnfolded={isUnfolded}
            isSheetRow={isSheetRow}
            isCompareCard={isCompareCard}
            isPivotHeaderTile={isPivotHeaderTile}
            iconControl={appearanceControl}
            sheetColumns={isSheetRow ? sheetColumns : undefined}
            compareKeys={isCompareCard ? compareKeys : undefined}
            onNeighborClick={onNeighborClick}
            onJumpToNode={onJumpToNode}
            onRowAnchorsChange={onRowAnchorsChange}
            onChange={changeData}
            onDone={stopEditing}
          />
        ) : (
          <div className="flex items-start py-2">
            {appearanceControl}
            <div className="min-w-0 flex-1">
              <Content
                id={id}
                type={type}
                data={data}
                entityType={entityType}
                isEditing={isEditing}
                isExpanded={isLayoutFocused && expandOnFocus}
                isUnfolded={isUnfolded}
                isSheetRow={isSheetRow}
                isCompareCard={isCompareCard}
                isPivotHeaderTile={isPivotHeaderTile}
                onNeighborClick={onNeighborClick}
                onJumpToNode={onJumpToNode}
                onRowAnchorsChange={onRowAnchorsChange}
                onChange={changeData}
                onDone={stopEditing}
              />
            </div>
          </div>
        )}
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
