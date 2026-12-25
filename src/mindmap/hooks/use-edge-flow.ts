import { useEffect, useRef, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import { getSelectedNodeIds } from '../../graph/state'
import { advanceFlow } from '../edges/flow'
import { useGraph } from '../state/store'

/**
 * Animates dashes along edges connected to the selected nodes. Returns how far
 * they've moved, in a ref so that each frame repaints without re-rendering.
 */
export function useEdgeFlow(canvasRef: RefObject<CanvasHandle | null>) {
  const offsetRef = useRef(0)
  const hasConnectedEdges = useGraph(({ document, selection }) => {
    const ids = getSelectedNodeIds(selection)
    return (
      ids.length > 0 &&
      document.edges.some(
        ({ from, to }) => ids.includes(from.nodeId) || ids.includes(to.nodeId),
      )
    )
  })

  useEffect(() => {
    if (!hasConnectedEdges) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frameId = 0
    let lastTime = performance.now()
    const tick = (now: number) => {
      const elapsed = Math.min(now - lastTime, 100)
      lastTime = now
      offsetRef.current = advanceFlow(offsetRef.current, elapsed)
      canvasRef.current?.requestDraw()
      frameId = requestAnimationFrame(tick)
    }
    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [hasConnectedEdges, canvasRef])

  return offsetRef
}
