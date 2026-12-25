import { useRef, type RefObject } from 'react'
import { GRID_SIZE } from '../../canvas/grid'
import type { CanvasPointerEvents } from '../../canvas/hooks/use-canvas-pointer'
import type { CanvasHandle } from '../../canvas/types'
import type { Point } from '../../geometry'
import type { HeightOf } from '../../graph/layout'
import type { NodeType } from '../../graph/model'
import * as ops from '../../graph/operations'
import { getSelectedNodeIds } from '../../graph/state'
import type { Hovered } from '../edges/highlight'
import { findEdgeAt } from '../edges/hit-test'
import { useSettings } from '../state/settings'
import { useMindMapStore } from '../state/store'

const snap = (value: number) => Math.round(value / GRID_SIZE) * GRID_SIZE

type Options = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  /** The type of node to add. */
  activeType: NodeType
  /** Null when every node is visible. */
  visibleNodeIds: ReadonlySet<string> | null
  onHoverChange: (hovered: Hovered) => void
}

/** Turns canvas clicks and drags into graph operations. */
export function useMindMapPointer({
  canvasRef,
  heightOf,
  activeType,
  visibleNodeIds,
  onHoverChange,
}: Options): Required<CanvasPointerEvents> {
  const store = useMindMapStore()
  /** Nodes that stay selected while dragging a selection box. */
  const marqueeBaseRef = useRef<readonly string[]>([])

  /** Compared on every pointer move, so only changes re-render. */
  const hoveredRef = useRef<Hovered>(null)

  const { run } = store.getState()
  const getSelectedIds = () =>
    getSelectedNodeIds(store.getState().graph.selection)
  const getEdgeAt = (point: Point) => {
    const { document } = store.getState().graph
    const visibleDoc = visibleNodeIds
      ? {
          ...document,
          nodes: document.nodes.filter((node) => visibleNodeIds.has(node.id)),
        }
      : document
    return findEdgeAt(
      visibleDoc,
      point,
      canvasRef.current?.getZoom() ?? 1,
      heightOf,
    )
  }

  return {
    onItemMove: (id, x, y) => {
      const { snapToGrid } = useSettings.getState()
      run(
        snapToGrid ? ops.moveNode(id, snap(x), snap(y)) : ops.moveNode(id, x, y),
      )
    },
    onHover: (nodeId, point) => {
      const edge = nodeId || !point ? undefined : getEdgeAt(point)
      const next: Hovered = nodeId
        ? { kind: 'node', id: nodeId }
        : edge
          ? { kind: 'edge', id: edge.id }
          : null
      const { current } = hoveredRef
      if (current?.kind === next?.kind && current?.id === next?.id) return
      hoveredRef.current = next
      onHoverChange(next)
    },
    onItemPress: (id, additive) => {
      if (additive) {
        run(ops.toggleNode(id))
      } else if (!getSelectedIds().includes(id)) {
        run(ops.selectNodes([id]))
      }
    },
    onItemClick: (id, additive) => {
      // Pressing a selected node keeps the group, in case it's dragged.
      if (!additive) run(ops.selectNodes([id]))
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
        ),
      ),
    onBackgroundClick: (point, additive) => {
      if (additive) return
      const edge = getEdgeAt(point)
      run(ops.select(edge ? { kind: 'edge', id: edge.id } : null))
    },
    onDoubleClick: (nodeId, point) => {
      if (nodeId) {
        run(ops.edit(nodeId))
      } else if (!getEdgeAt(point)) {
        run(ops.addNodeAt(point, activeType))
      }
    },
  }
}
