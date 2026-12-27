import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type RefObject,
} from 'react'
import type { CanvasHandle } from '../../canvas/types'
import { cn } from '../../components/ui/cn'
import {
  AddChildIcon,
  ConnectIcon,
  DuplicateIcon,
  EditIcon,
  FoldIcon,
  MoreHorizontalIcon,
  NotesIcon,
  UnfoldIcon,
} from '../../components/ui/icons'
import { NodeAction } from './NodeAction'
import { isEntityNode } from '../../graph/model'
import * as ops from '../../graph/operations'
import { getSelectedNodeIds } from '../../graph/state'
import { useExploreStore, type ExploreMode } from '../state/explore'
import { useGraph, useRun } from '../state/store'
import { computeActionBarPlacement, MOD_KEY } from './types'

const HOVER_LEAVE_MS = 180
const MIN_HOVER_ZOOM = 0.4
const MIN_SELECT_ZOOM = 0.25

type Props = {
  canvasRef: RefObject<CanvasHandle | null>
  /** The mode that places nodes. */
  layoutMode: ExploreMode
  /** Raw hovered real node ID (null when hovering a proxy, edge, or background). */
  hoveredNodeId: string | null
  /** Whether a connection drag is currently active. */
  isConnecting: boolean
  /** Whether any right-click context menu is currently open (excluding this bar's More menu). */
  isExternalMenuOpen: boolean
  /** Node ID whose More Actions menu was opened from this bar. */
  moreMenuNodeId: string | null
  onAddChild: (nodeId: string) => void
  onOpenMoreMenu: (nodeId: string, anchorRect: { x: number; y: number; width: number; height: number }) => void
  onRegisterSync: (fn: (() => void) | null) => void
}

/**
 * Level 1 floating action bar rendered in screen space above the hovered or
 * single-selected node. Tracks camera motion and node glides via direct DOM
 * transforms with zero per-frame React re-renders.
 */
export const NodeActionBar = memo(function NodeActionBar({
  canvasRef,
  layoutMode,
  hoveredNodeId,
  isConnecting,
  isExternalMenuOpen,
  moreMenuNodeId,
  onAddChild,
  onOpenMoreMenu,
  onRegisterSync,
}: Props) {
  const run = useRun()
  const selection = useGraph((graph) => graph.selection)
  const editing = useGraph((graph) => graph.editing)
  const nodes = useGraph((graph) => graph.document.nodes)

  const unfoldedNodeId = useExploreStore((state) => state.unfoldedNodeId)
  const activeMode = useExploreStore((state) => state.activeMode)
  const arrangePreview = useExploreStore((state) => state.arrangePreview)
  const summon = useExploreStore((state) => state.summon)
  const activeLens = useExploreStore((state) => state.activeLens)
  const workingSetSize = useExploreStore((state) => state.workingSetIds.size)
  const { toggleUnfoldedNode, setFullNotesNode, openSummon, clearInspection } = useExploreStore.getState()

  const selectedIds = getSelectedNodeIds(selection)
  const singleSelectedId = selection?.kind === 'nodes' && selectedIds.length === 1 ? selectedIds[0] : null
  const hasMultiOrEdgeSelection = selection !== null && (selection.kind === 'edge' || selectedIds.length > 1)

  const isSuppressed =
    editing !== null ||
    isConnecting ||
    isExternalMenuOpen ||
    arrangePreview !== null ||
    summon !== null ||
    hasMultiOrEdgeSelection

  // Render immediately on hover; only retain the last hovered node briefly on
  // leave so crossing the gap from node to toolbar never drops hover.
  const [stickyHoverId, setStickyHoverId] = useState<string | null>(null)
  const [isBarHovered, setIsBarHovered] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  if (!isSuppressed && hoveredNodeId && hoveredNodeId !== stickyHoverId) {
    setStickyHoverId(hoveredNodeId)
  }

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => {
    clearTimer()
    if (
      isSuppressed ||
      hoveredNodeId !== null ||
      isBarHovered ||
      moreMenuNodeId !== null ||
      stickyHoverId === null
    ) {
      return clearTimer
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      setStickyHoverId(null)
    }, HOVER_LEAVE_MS)
    return clearTimer
  }, [hoveredNodeId, stickyHoverId, isBarHovered, isSuppressed, moreMenuNodeId, clearTimer])

  const effectiveHoverId = isSuppressed ? null : (hoveredNodeId ?? stickyHoverId)

  // Target precedence: open More menu -> hovered node -> single-selected node.
  const candidateId = isSuppressed ? null : (moreMenuNodeId ?? effectiveHoverId ?? singleSelectedId)

  const targetNode = candidateId ? (nodes.find((node) => node.id === candidateId) ?? null) : null

  // Suppress on Pivot header tiles and on hover in Sheet view (densely stacked rows).
  const isHoverOnly = targetNode !== null && targetNode.id !== singleSelectedId && targetNode.id !== moreMenuNodeId
  const isPivotHeaderTile =
    targetNode !== null &&
    layoutMode?.kind === 'pivot' &&
    layoutMode.mode === 'relation-matrix' &&
    layoutMode.colType === targetNode.type
  const isSheetHover =
    targetNode !== null && isHoverOnly && layoutMode?.kind === 'sheet' && layoutMode.entityType === targetNode.type

  const activeNode = targetNode && !isPivotHeaderTile && !isSheetHover ? targetNode : null

  const hasActiveStrip =
    activeMode !== null || arrangePreview !== null || activeLens !== null || workingSetSize > 0
  const safeTop = hasActiveStrip ? 96 : 60
  const safeBottom = singleSelectedId !== null ? 60 : 16

  const barRef = useRef<HTMLDivElement>(null)
  const syncStateRef = useRef({
    nodeId: activeNode?.id ?? null,
    isHoverOnly,
    safeTop,
    safeBottom,
    isMoreOpen: moreMenuNodeId !== null,
  })

  const syncPosition = useCallback(() => {
    const el = barRef.current
    const canvas = canvasRef.current
    const { nodeId, isHoverOnly: hoverOnly, safeTop: top, safeBottom: bottom, isMoreOpen } = syncStateRef.current
    if (!el || !canvas || !nodeId) return

    const hide = () => {
      el.style.visibility = 'hidden'
      el.style.pointerEvents = 'none'
    }

    if (!isMoreOpen && canvas.isGestureActive()) {
      hide()
      return
    }

    const zoom = canvas.getZoom()
    const minZoom = hoverOnly ? MIN_HOVER_ZOOM : MIN_SELECT_ZOOM
    if (!isMoreOpen && zoom < minZoom) {
      hide()
      return
    }

    const nodeRect = canvas.getItemScreenRect(nodeId)
    if (!nodeRect) {
      hide()
      return
    }

    const viewport = canvas.getViewportSize()
    const barSize = {
      width: el.offsetWidth || 192,
      height: el.offsetHeight || 32,
    }
    const placement = computeActionBarPlacement({
      nodeRect,
      barSize,
      viewport,
      safeTop: top,
      safeBottom: bottom,
    })

    if (!placement.visible) {
      hide()
      return
    }

    el.dataset.placement = placement.placement
    el.style.transform = `translate3d(${placement.x}px, ${placement.y}px, 0)`
    el.style.visibility = 'visible'
    el.style.pointerEvents = 'auto'
  }, [canvasRef])

  useLayoutEffect(() => {
    syncStateRef.current = {
      nodeId: activeNode?.id ?? null,
      isHoverOnly,
      safeTop,
      safeBottom,
      isMoreOpen: moreMenuNodeId !== null,
    }
    onRegisterSync(syncPosition)
    syncPosition()
    return () => onRegisterSync(null)
  }, [onRegisterSync, syncPosition, activeNode?.id, isHoverOnly, safeTop, safeBottom, moreMenuNodeId])

  if (!activeNode) return null

  const nodeId = activeNode.id
  const isEntity = isEntityNode(activeNode)
  const isUnfolded = unfoldedNodeId === nodeId
  const hasNotes = isEntity && Boolean(activeNode.data.notes?.trim())
  const canAddChild = layoutMode === null || layoutMode.kind === 'gravity' || layoutMode.kind === 'ribbon'
  const isEmphasized = !isHoverOnly || moreMenuNodeId === nodeId

  const FoldToggleIcon = isUnfolded ? FoldIcon : UnfoldIcon
  const handleToggleUnfold = () => {
    if (!isEntity) return
    if (activeMode?.kind === 'compare') clearInspection()
    toggleUnfoldedNode(nodeId)
  }

  const handleOpenMore = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    onOpenMoreMenu(nodeId, {
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
    })
  }

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label="Node Quick Actions"
      data-placement="above"
      style={{ visibility: 'hidden' }}
      onPointerEnter={() => setIsBarHovered(true)}
      onPointerLeave={() => setIsBarHovered(false)}
      className={cn(
        'group/action-bar fixed top-0 left-0 z-10 flex h-8 items-center border bg-surface select-none',
        isEmphasized ? 'border-border-strong' : 'border-border',
      )}
    >
      {/* Invisible pointer bridge across the gap between the node and the bar. */}
      <div
        aria-hidden="true"
        className="absolute right-0 left-0 h-3 group-data-[placement=above]/action-bar:top-full group-data-[placement=below]/action-bar:bottom-full"
      />

      <NodeAction label="Edit" shortcut={isEntity ? undefined : 'Space'} onClick={() => run(ops.edit(nodeId))}>
        <EditIcon width={15} height={15} />
      </NodeAction>
      {isEntity && (
        <>
          <NodeAction
            label={isUnfolded ? 'Fold Card' : 'Unfold Card'}
            shortcut="Space"
            aria-pressed={isUnfolded}
            onClick={handleToggleUnfold}
          >
            <FoldToggleIcon width={15} height={15} />
          </NodeAction>
          <NodeAction label={hasNotes ? 'Edit Notes' : 'Add Notes'} onClick={() => setFullNotesNode(nodeId)}>
            <NotesIcon width={15} height={15} />
            {hasNotes && <span aria-hidden="true" className="absolute top-1.5 right-1.5 size-1 bg-foreground" />}
          </NodeAction>
        </>
      )}
      {canAddChild && (
        <NodeAction label="Add Child" shortcut="Tab" onClick={() => onAddChild(nodeId)}>
          <AddChildIcon width={15} height={15} />
        </NodeAction>
      )}
      <NodeAction
        label="Connect"
        shortcut="C"
        onClick={() => openSummon({ sourceId: nodeId, portId: 'right', direction: 'out' })}
      >
        <ConnectIcon width={15} height={15} />
      </NodeAction>
      {!isEntity && (
        <NodeAction label="Duplicate" shortcut={MOD_KEY + 'D'} onClick={() => run(ops.duplicateNodes([nodeId]))}>
          <DuplicateIcon width={15} height={15} />
        </NodeAction>
      )}
      <span aria-hidden="true" className="h-5 w-px bg-border" />
      <NodeAction
        label="More Actions"
        aria-haspopup="menu"
        aria-expanded={moreMenuNodeId === nodeId}
        onClick={handleOpenMore}
      >
        <MoreHorizontalIcon width={15} height={15} />
      </NodeAction>
    </div>
  )
})
