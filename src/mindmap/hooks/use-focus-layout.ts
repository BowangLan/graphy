import { useEffect, useMemo, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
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

/**
 * Applies the focus layout, camera framing, and node visibility filter when
 * `focusBehavior` is `'relayout'` and a single node is selected.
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
    if (!focusedId) return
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
