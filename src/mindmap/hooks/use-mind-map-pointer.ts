import { useRef, type RefObject } from 'react'
import { snapToGrid } from '../../canvas/grid'
import type { CanvasPointerEvents } from '../../canvas/hooks/use-canvas-pointer'
import type { CanvasHandle } from '../../canvas/types'
import type { Point } from '../../geometry'
import type { HeightOf, WidthOf } from '../../graph/layout'
import type { MindMapNode, NodeType } from '../../graph/model'
import * as ops from '../../graph/operations'
import { getSelectedNodeIds, selectionOf } from '../../graph/state'
import type { RowAnchorY } from '../edges/anchors'
import type { Hovered } from '../edges/highlight'
import { findEdgeAt } from '../edges/hit-test'
import { playSound } from '../sounds/player'
import { useSettings } from '../state/settings'
import { useMindMapStore } from '../state/store'
import { isProxyNodeId, stripProxyNodeId } from './use-explore-controller'

type Options = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  widthOf?: WidthOf
  /** The type of node to add. */
  activeType: NodeType
  /** Null when every node is visible. */
  visibleNodeIds: ReadonlySet<string> | null
  /** The visible nodes, where they're shown. */
  placedNodes: readonly MindMapNode[]
  /** Returns whether it handled the drag, so the map stays as it is. */
  onItemMove: (id: string, x: number, y: number) => boolean
  hiddenEdgeLabels?: ReadonlySet<string>
  rowAnchorY?: RowAnchorY
  compareBottomPortNodeIds?: ReadonlySet<string> | null
  timelineArcNodeIds?: ReadonlySet<string> | null
  onHoverChange: (hovered: Hovered) => void
  /** Optional intercept for double-clicking empty canvas space (e.g. inside an Axis lane). */
  onDoubleClickEmpty?: (point: Point) => boolean
  /** Optional jump handler when clicking a Telescope Pull proxy card. */
  onJumpToNode?: (nodeId: string) => void
  /** Optional walk-in-place handler when clicking a floating connected satellite node. */
  onWalkSatellite?: (nodeId: string) => boolean
}

/** Turns canvas clicks and drags into graph operations. */
export function useMindMapPointer({
  canvasRef,
  heightOf,
  widthOf,
  activeType,
  visibleNodeIds,
  placedNodes,
  onItemMove,
  hiddenEdgeLabels,
  rowAnchorY,
  compareBottomPortNodeIds,
  timelineArcNodeIds,
  onHoverChange,
  onDoubleClickEmpty,
  onJumpToNode,
  onWalkSatellite,
}: Options): Required<CanvasPointerEvents> {
  const store = useMindMapStore()
  /** Nodes that stay selected while dragging a selection box. */
  const marqueeBaseRef = useRef<readonly string[]>([])

  /** Whether the last press cleared a selection, so its click does nothing. */
  const didPressClearRef = useRef(false)

  /** Compared on every pointer move, so only changes re-render. */
  const hoveredRef = useRef<Hovered>(null)

  const { run } = store.getState()
  const getSelectedIds = () =>
    getSelectedNodeIds(store.getState().graph.selection)
  const getEdgeAt = (point: Point) => {
    const { document } = store.getState().graph
    return findEdgeAt(
      { ...document, nodes: [...placedNodes] },
      point,
      canvasRef.current?.getZoom() ?? 1,
      heightOf,
      {
        hiddenEdgeLabels,
        widthOf,
        rowAnchorY,
        compareBottomPortNodeIds,
        timelineArcNodeIds,
      },
    )
  }

  return {
    onItemMove: (id, x, y) => {
      if (isProxyNodeId(id) || onItemMove(id, x, y)) return
      const { snapToGrid: isSnapping } = useSettings.getState()
      run(
        isSnapping
          ? ops.moveNode(id, snapToGrid(x), snapToGrid(y))
          : ops.moveNode(id, x, y),
      )
    },
    onHover: (nodeId, point) => {
      const normalizedNodeId = nodeId ? stripProxyNodeId(nodeId) : null
      const edge = normalizedNodeId || !point ? undefined : getEdgeAt(point)
      const next: Hovered = normalizedNodeId
        ? { kind: 'node', id: normalizedNodeId }
        : edge
          ? { kind: 'edge', id: edge.id }
          : null
      const { current } = hoveredRef
      if (current?.kind === next?.kind && current?.id === next?.id) return
      if (next?.kind === 'node') playSound('hover')
      hoveredRef.current = next
      onHoverChange(next)
    },
    onItemPress: (id, additive) => {
      didPressClearRef.current = false
      if (isProxyNodeId(id)) return
      if (!additive && onWalkSatellite?.(id)) {
        didPressClearRef.current = true
        return
      }
      if (additive) {
        run(ops.toggleNode(id))
      } else if (!getSelectedIds().includes(id)) {
        didPressClearRef.current = store.getState().graph.selection !== null
        run(ops.clickSelect(selectionOf([id])))
      }
    },
    onItemClick: (id, additive) => {
      if (isProxyNodeId(id)) {
        const realId = stripProxyNodeId(id)
        run(ops.clickSelect(selectionOf([realId])))
        if (getSelectedIds().includes(realId)) onJumpToNode?.(realId)
        return
      }
      // Pressing a selected node keeps the group, in case it's dragged.
      if (!additive && !didPressClearRef.current) run(ops.moveSelectionTo(id))
    },
    onMarqueeStart: (additive) => {
      marqueeBaseRef.current = additive ? getSelectedIds() : []
    },
    onMarqueeChange: (rect) =>
      run(
        ops.selectInRect(
          rect,
          marqueeBaseRef.current,
          visibleNodeIds ?? undefined,
          { nodes: placedNodes, widthOf },
        ),
      ),
    onBackgroundClick: (point, additive) => {
      if (additive) return
      const edge = getEdgeAt(point)
      run(ops.clickSelect(edge ? { kind: 'edge', id: edge.id } : null))
    },
    onDoubleClick: (nodeId, point) => {
      if (nodeId) {
        if (isProxyNodeId(nodeId)) {
          const realId = stripProxyNodeId(nodeId)
          run(ops.selectNodes([realId]))
          onJumpToNode?.(realId)
          return
        }
        run(ops.edit(nodeId))
      } else if (!getEdgeAt(point)) {
        if (onDoubleClickEmpty?.(point)) return
        run(ops.addNodeAt(point, activeType))
      }
    },
  }
}
