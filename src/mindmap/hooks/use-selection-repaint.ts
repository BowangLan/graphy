import { useEffect, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import type { Selection } from '../../graph/model'

/** Matches the 200ms node expand/collapse CSS transition with a small buffer. */
const NODE_TRANSITION_MS = 240

/**
 * Repaints the canvas while nodes expand or collapse after the selection
 * changes, so HTML-in-Canvas and connected edge anchors animate smoothly.
 */
export function useSelectionRepaint(
  canvasRef: RefObject<CanvasHandle | null>,
  selection: Selection,
) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frameId = 0
    const start = performance.now()
    const tick = (now: number) => {
      canvasRef.current?.requestDraw()
      if (now - start < NODE_TRANSITION_MS) {
        frameId = requestAnimationFrame(tick)
      }
    }
    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [selection, canvasRef])
}
