import { useEffect, useRef, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import { advanceFlow } from '../edges/flow'
import { createHighlightTest, type Hovered } from '../edges/highlight'
import { useGraph } from '../state/store'

/**
 * Animates dashes along highlighted edges. Returns how far they've moved, in a ref so that each frame repaints without re-rendering.
 */
export function useEdgeFlow(
  canvasRef: RefObject<CanvasHandle | null>,
  hovered: Hovered,
  forcedHighlightedEdgeIds?: ReadonlySet<string> | null,
) {
  const offsetRef = useRef(0)
  const hasHighlights = useGraph(({ document, selection }) =>
    document.edges.some(
      createHighlightTest(selection, hovered, {
        forcedEdgeIds: forcedHighlightedEdgeIds,
      }),
    ),
  )

  useEffect(() => {
    if (!hasHighlights) return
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
  }, [hasHighlights, canvasRef])

  return offsetRef
}
