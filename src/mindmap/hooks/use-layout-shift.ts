import { useCallback, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import { boundsOf } from '../../graph/geometry'
import { getNodeRect, type HeightOf } from '../../graph/layout'
import { DEFAULT_LAYOUT, type LayoutType } from '../../graph/layouts'
import type { EdgeType, MindMapDocument } from '../../graph/model'
import * as ops from '../../graph/operations'
import { getFocusedNodeId } from '../../graph/state'
import { useExploreStore } from '../state/explore'
import { useSettings } from '../state/settings'
import { useMindMapStore } from '../state/store'
import type { Placement } from './use-explore-controller'

type Options = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  placementRef: RefObject<Placement | null>
}

/**
 * Arranging the map, which is the only layout that changes where it keeps its
 * nodes, and only once applied. Also loads maps and shows all of one.
 *
 * Does not subscribe to nodes or selection so callers like `MindMapWorkspace`
 * never re-render when the graph changes.
 */
export function useLayoutShift({
  canvasRef,
  heightOf,
  placementRef,
}: Options) {
  const store = useMindMapStore()

  /** Fits everything on the canvas, once pending changes are placed on it. */
  const showAll = useCallback(
    (options?: { instant?: boolean }) => {
      requestAnimationFrame(() => {
        const placement = placementRef.current
        if (!placement?.nodes.length) return
        const { nodes, frameBounds, widthOf } = placement
        const rects = nodes.map((node) => getNodeRect(node, heightOf, widthOf))
        canvasRef.current?.fit(
          boundsOf(frameBounds ? [...rects, frameBounds] : rects),
          options,
        )
      })
    },
    [placementRef, canvasRef, heightOf],
  )

  /** Shows an arrangement without changing the map, until it's applied. */
  const previewArrange = useCallback(
    (layout: LayoutType) => {
      const { graph, run } = store.getState()
      const explore = useExploreStore.getState()
      const snapshot = explore.arrangePreview?.snapshot ?? {
        camera: canvasRef.current?.getCamera() ?? null,
        selection: graph.selection,
      }
      explore.setUnfoldedNode(null)
      explore.clearInspection()
      explore.setArrangePreview({ layout, snapshot })
      // A focused node would bring its own layout back once this is applied.
      const focusOnSelect = useSettings.getState().focusBehavior === 'relayout'
      if (getFocusedNodeId(graph.selection, focusOnSelect)) {
        run(ops.select(null))
      }
      showAll()
    },
    [store, canvasRef, showAll],
  )

  /** Moves the map's nodes to where the preview shows them. */
  const applyArrangePreview = useCallback(() => {
    const explore = useExploreStore.getState()
    const layout = explore.arrangePreview?.layout
    if (!layout) return
    store.getState().run(ops.shiftLayout({ kind: 'arrange', layout }))
    // The map itself is a cloud now, so its nodes can be dragged from there.
    explore.updateActiveViewSpec((spec) =>
      spec.kind === 'graph'
        ? { ...spec, layout: layout === 'cloud' ? 'freeform' : layout }
        : spec,
    )
    explore.setArrangePreview(null)
  }, [store])

  /** Goes back to the selection and camera from before the preview. */
  const cancelArrangePreview = useCallback(() => {
    const explore = useExploreStore.getState()
    const preview = explore.arrangePreview
    if (!preview) return
    explore.setArrangePreview(null)
    store.getState().run(ops.select(preview.snapshot.selection))
    if (preview.snapshot.camera) {
      canvasRef.current?.glideTo(preview.snapshot.camera)
    }
  }, [store, canvasRef])

  /** Loads a fresh document, seeds preset starter views, arranges it, and frames it instantly. */
  const loadDocument = useCallback(
    (document: MindMapDocument, edgeType: EdgeType, presetId?: string) => {
      const { run } = store.getState()
      if (presetId) {
        useExploreStore.getState().initViewsForPreset(presetId, document)
      } else {
        useExploreStore.getState().resetExplore()
      }
      run(ops.loadDocument(document))
      run(ops.shiftLayout({ kind: 'arrange', layout: DEFAULT_LAYOUT }))
      run(ops.setEdgeType(edgeType))
      showAll({ instant: true })
    },
    [store, showAll],
  )

  return {
    previewArrange,
    applyArrangePreview,
    cancelArrangePreview,
    loadDocument,
    showAll,
  }
}
