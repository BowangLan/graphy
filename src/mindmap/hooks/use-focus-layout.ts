import { useEffect, useMemo, useRef, type RefObject } from 'react'
import type { Camera } from '../../canvas/camera'
import type { CanvasHandle } from '../../canvas/types'
import type { Point } from '../../geometry'
import { boundsOf } from '../../graph/geometry'
import { getNodeRect, type HeightOf } from '../../graph/layout'
import { classifyNeighbors } from '../../graph/layouts/focus'
import * as ops from '../../graph/operations'
import { getSelectedNodeIds } from '../../graph/state'
import { useSettings } from '../state/settings'
import { useGraph, useMindMapStore } from '../state/store'

type Options = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
}

type FocusSnapshot = {
  positions: Map<string, Point>
  camera: Camera | null
}

/**
 * Applies the focus layout, camera framing, and node visibility filter when
 * `focusBehavior` is `'relayout'` and a single node is selected. Restores the
 * pre-select layout and camera when deselected.
 */
export function useFocusLayout({ canvasRef, heightOf }: Options) {
  const store = useMindMapStore()
  const { run } = store.getState()
  const nodes = useGraph((graph) => graph.document.nodes)
  const edges = useGraph((graph) => graph.document.edges)
  const selection = useGraph((graph) => graph.selection)
  const focusBehavior = useSettings((settings) => settings.focusBehavior)
  const focusHideOthers = useSettings((settings) => settings.focusHideOthers)
  const focusExpandNode = useSettings((settings) => settings.focusExpandNode)
  const snapshotRef = useRef<FocusSnapshot | null>(null)

  const selectedIds = getSelectedNodeIds(selection)
  const focusedId =
    focusBehavior === 'relayout' && selectedIds.length === 1
      ? selectedIds[0]
      : null

  const visibleNodeIds = useMemo<ReadonlySet<string> | null>(() => {
    if (!focusedId || !focusHideOthers) return null
    const ids = new Set<string>([focusedId])
    for (const edge of edges) {
      if (edge.from.nodeId === focusedId) ids.add(edge.to.nodeId)
      if (edge.to.nodeId === focusedId) ids.add(edge.from.nodeId)
    }
    return ids
  }, [edges, focusedId, focusHideOthers])

  const visibleNodes = useMemo(
    () =>
      visibleNodeIds
        ? nodes.filter((node) => visibleNodeIds.has(node.id))
        : nodes,
    [nodes, visibleNodeIds],
  )

  useEffect(() => {
    if (!focusedId) {
      const snapshot = snapshotRef.current
      if (!snapshot) return
      snapshotRef.current = null
      run(ops.restorePositions(snapshot.positions))
      if (snapshot.camera) {
        canvasRef.current?.glideTo(snapshot.camera)
      }
      return
    }

    const currentNodes = store.getState().graph.document.nodes
    const isStale =
      snapshotRef.current !== null &&
      !currentNodes.some((node) => snapshotRef.current!.positions.has(node.id))
    if (!snapshotRef.current || isStale) {
      snapshotRef.current = {
        positions: new Map(
          currentNodes.map((node) => [node.id, { x: node.x, y: node.y }]),
        ),
        camera: canvasRef.current?.getCamera() ?? null,
      }
    }

    run(ops.focusNode(focusedId, { scatterOthers: !focusHideOthers }))
    const { document } = store.getState().graph
    const { focusIds } = classifyNeighbors(document, focusedId)
    const clusterRects = document.nodes
      .filter((node) => focusIds.has(node.id))
      .map((node) => getNodeRect(node, heightOf))
    if (clusterRects.length) {
      canvasRef.current?.fit(boundsOf(clusterRects))
    }
    canvasRef.current?.requestDraw()
  }, [
    focusedId,
    focusBehavior,
    focusHideOthers,
    focusExpandNode,
    run,
    store,
    canvasRef,
    heightOf,
  ])

  return { visibleNodes, visibleNodeIds }
}
