import { useCallback, type RefObject } from 'react'
import type { Camera } from '../../canvas/camera'
import type { CanvasHandle } from '../../canvas/types'
import type { Point } from '../../geometry'
import { boundsOf } from '../../graph/geometry'
import { getNodeRect, type HeightOf } from '../../graph/layout'
import { DEFAULT_LAYOUT, type LayoutType } from '../../graph/layouts'
import { classifyNeighbors } from '../../graph/layouts/focus'
import type { EdgeType, MindMapDocument } from '../../graph/model'
import * as ops from '../../graph/operations'
import { useExploreStore } from '../state/explore'
import { useMindMapStore } from '../state/store'

export type FocusSnapshot = {
  positions: Map<string, Point>
  camera: Camera | null
}

type Options = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  focusSnapshotRef: RefObject<FocusSnapshot | null>
}

/**
 * Unified coordinator for all UI layout shifts: runs the graph layout shift
 * operation, manages focus snapshots and reversible arrange previews, and
 * frames the camera in lockstep.
 *
 * Does not subscribe to nodes or selection so callers like `MindMapWorkspace`
 * never re-render when the graph changes.
 */
export function useLayoutShift({
  canvasRef,
  heightOf,
  focusSnapshotRef,
}: Options) {
  const store = useMindMapStore()

  const showAll = useCallback(
    (options?: { instant?: boolean }) => {
      const { nodes } = store.getState().graph.document
      if (!nodes.length) return
      canvasRef.current?.fit(
        boundsOf(nodes.map((node) => getNodeRect(node, heightOf))),
        options,
      )
    },
    [store, canvasRef, heightOf],
  )

  /** Arranges every node with a layout, clears any focus snapshot, and fits the map. */
  const arrange = useCallback(
    (layout: LayoutType, options?: { instant?: boolean }) => {
      const explore = useExploreStore.getState()
      explore.setArrangePreview(null)
      explore.clearActiveMode()
      explore.setUnfoldedNode(null)
      explore.setHygieneOpen(false)
      focusSnapshotRef.current = null
      store.getState().run(ops.shiftLayout({ kind: 'arrange', layout }))
      showAll(options)
    },
    [store, focusSnapshotRef, showAll],
  )

  /**
   * Previews an arrangement non-destructively, capturing the original node
   * positions, camera, and selection so the user can switch layouts or cancel
   * cleanly without compounding coordinates.
   */
  const previewArrange = useCallback(
    (layout: LayoutType) => {
      const { graph, run } = store.getState()
      const explore = useExploreStore.getState()
      const existingPreview = explore.arrangePreview

      if (existingPreview) {
        run(
          ops.shiftLayout({
            kind: 'restore',
            positions: existingPreview.snapshot.positions,
          }),
        )
        explore.setArrangePreview({
          layout,
          snapshot: existingPreview.snapshot,
        })
      } else {
        const snapshot = {
          positions: new Map(
            graph.document.nodes.map((node) => [
              node.id,
              { x: node.x, y: node.y },
            ]),
          ),
          camera: canvasRef.current?.getCamera() ?? null,
          selection: graph.selection,
        }
        explore.setArrangePreview({ layout, snapshot })
      }

      explore.setUnfoldedNode(null)
      explore.clearInspection()
      focusSnapshotRef.current = null
      run(ops.shiftLayout({ kind: 'arrange', layout }))
      showAll()
    },
    [store, canvasRef, focusSnapshotRef, showAll],
  )

  /** Commits the current arranged preview positions by closing the preview session. */
  const applyArrangePreview = useCallback(() => {
    const explore = useExploreStore.getState()
    const layout = explore.arrangePreview?.layout
    if (layout) {
      explore.updateActiveViewSpec((spec) =>
        spec.kind === 'graph' ? { ...spec, layout } : spec,
      )
    }
    explore.setArrangePreview(null)
  }, [])

  /** Reverts an active arrange preview back to its captured positions, selection, and camera. */
  const cancelArrangePreview = useCallback(() => {
    const explore = useExploreStore.getState()
    const preview = explore.arrangePreview
    if (!preview) return
    explore.setArrangePreview(null)
    const { run } = store.getState()
    run(
      ops.shiftLayout({
        kind: 'restore',
        positions: preview.snapshot.positions,
      }),
    )
    run(ops.select(preview.snapshot.selection))
    if (preview.snapshot.camera) {
      canvasRef.current?.glideTo(preview.snapshot.camera)
    }
  }, [store, canvasRef])

  /** Focuses the layout around `nodeId`, saving a pre-focus snapshot if needed. */
  const focus = useCallback(
    (nodeId: string, { scatterOthers }: { scatterOthers: boolean }) => {
      const { graph, run } = store.getState()
      const currentNodes = graph.document.nodes
      const snapshot = focusSnapshotRef.current
      const isStale =
        snapshot !== null &&
        !currentNodes.some((node) => snapshot.positions.has(node.id))

      if (!snapshot || isStale) {
        focusSnapshotRef.current = {
          positions: new Map(
            currentNodes.map((node) => [node.id, { x: node.x, y: node.y }]),
          ),
          camera: canvasRef.current?.getCamera() ?? null,
        }
      }

      run(ops.shiftLayout({ kind: 'focus', nodeId, scatterOthers }))

      const { document } = store.getState().graph
      const { focusIds } = classifyNeighbors(document, nodeId)
      const clusterRects = document.nodes
        .filter((node) => focusIds.has(node.id))
        .map((node) => getNodeRect(node, heightOf))
      if (clusterRects.length) {
        canvasRef.current?.fit(boundsOf(clusterRects))
      }
    },
    [store, canvasRef, heightOf, focusSnapshotRef],
  )

  /** Restores the pre-focus node positions and camera, if a snapshot is active. */
  const restoreFocus = useCallback(() => {
    const snapshot = focusSnapshotRef.current
    if (!snapshot) return
    focusSnapshotRef.current = null
    store
      .getState()
      .run(ops.shiftLayout({ kind: 'restore', positions: snapshot.positions }))
    if (snapshot.camera) {
      canvasRef.current?.glideTo(snapshot.camera)
    }
  }, [store, canvasRef, focusSnapshotRef])

  /** Loads a fresh document, seeds preset starter views, arranges it, and frames it instantly. */
  const loadDocument = useCallback(
    (document: MindMapDocument, edgeType: EdgeType, presetId?: string) => {
      const { run } = store.getState()
      if (presetId) {
        useExploreStore.getState().initViewsForPreset(presetId, document)
      } else {
        useExploreStore.getState().resetExplore()
      }
      focusSnapshotRef.current = null
      run(ops.loadDocument(document))
      run(ops.shiftLayout({ kind: 'arrange', layout: DEFAULT_LAYOUT }))
      run(ops.setEdgeType(edgeType))
      showAll({ instant: true })
    },
    [store, focusSnapshotRef, showAll],
  )

  return {
    arrange,
    previewArrange,
    applyArrangePreview,
    cancelArrangePreview,
    focus,
    restoreFocus,
    loadDocument,
    showAll,
  }
}
