import { useLayoutEffect, useMemo, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import type { HeightOf } from '../../graph/layout'
import { getFocusedNodeId } from '../../graph/state'
import { useSettings } from '../state/settings'
import { useGraph } from '../state/store'
import { useLayoutShift, type FocusSnapshot } from './use-layout-shift'

type Options = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  focusSnapshotRef: RefObject<FocusSnapshot | null>
  /** When true, spatial explore modes own layout & focus snapshots. */
  disabled?: boolean
}

/**
 * Applies the focus layout, camera framing, and node visibility filter around
 * the focused node (see `getFocusedNodeId`). Restores the earlier layout and
 * camera when no node is focused.
 */
export function useFocusLayout({
  canvasRef,
  heightOf,
  focusSnapshotRef,
  disabled = false,
}: Options) {
  const nodes = useGraph((graph) => graph.document.nodes)
  const edges = useGraph((graph) => graph.document.edges)
  const selection = useGraph((graph) => graph.selection)
  const focusBehavior = useSettings((settings) => settings.focusBehavior)
  const focusHideOthers = useSettings((settings) => settings.focusHideOthers)
  const focusExpandNode = useSettings((settings) => settings.focusExpandNode)
  const { focus, restoreFocus } = useLayoutShift({
    canvasRef,
    heightOf,
    focusSnapshotRef,
  })

  const focusedId = disabled
    ? null
    : getFocusedNodeId(selection, focusBehavior === 'relayout')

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

  useLayoutEffect(() => {
    if (disabled) return
    if (!focusedId) {
      restoreFocus()
      return
    }
    focus(focusedId, { scatterOthers: !focusHideOthers })
  }, [
    disabled,
    focusedId,
    focusBehavior,
    focusHideOthers,
    focusExpandNode,
    focus,
    restoreFocus,
  ])

  return { visibleNodes, visibleNodeIds }
}
