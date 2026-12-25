import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import type { Gesture } from '../gesture'
import {
  DRAG_STEP_MS,
  MOVE_MS,
  prefersReducedMotion,
  type ItemMotion,
} from '../motion'
import type { CanvasItem } from '../types'

type Options = {
  motion: ItemMotion
  items: readonly CanvasItem[]
  gestureRef: RefObject<Gesture>
  /** Dragged items move in steps, so ease between them. */
  isDragStepped: boolean
  requestDraw: () => void
}

/**
 * Eases items that move to their new place, however they were moved. Ones being
 * dragged freely stay under the pointer instead.
 */
export function useItemMotion({
  motion,
  items,
  gestureRef,
  isDragStepped,
  requestDraw,
}: Options) {
  const frameRef = useRef(0)

  useLayoutEffect(() => {
    const { drag } = gestureRef.current
    const isDragging = drag?.mode === 'item' && drag.moved
    let duration = MOVE_MS
    if (isDragging) duration = isDragStepped ? DRAG_STEP_MS : 0
    if (prefersReducedMotion()) duration = 0
    const now = performance.now()
    motion.update(items, now, duration)
    if (!motion.isMoving(now)) return

    const tick = () => {
      // Checked before drawing, so the last frame shows items at rest.
      const isMoving = motion.isMoving(performance.now())
      requestDraw()
      if (isMoving) frameRef.current = requestAnimationFrame(tick)
    }
    cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(tick)
  }, [motion, items, gestureRef, isDragStepped, requestDraw])

  useEffect(() => () => cancelAnimationFrame(frameRef.current), [])
}
