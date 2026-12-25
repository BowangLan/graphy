import { useCallback, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import { boundsOf } from '../../graph/geometry'
import { getNodeRect, type HeightOf } from '../../graph/layout'
import { useMindMapStore } from '../state/store'

/** Returns a function that moves the view to show every node. */
export function useShowAll(
  canvasRef: RefObject<CanvasHandle | null>,
  heightOf: HeightOf,
) {
  const store = useMindMapStore()

  return useCallback(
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
}
