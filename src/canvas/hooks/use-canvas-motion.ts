import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from 'react'
import type { Camera } from '../camera'
import type { Gesture } from '../gesture'
import {
  prefersReducedMotion,
  SPRING_PRESETS,
  type CanvasMotion,
} from '../motion'
import type { CanvasItem } from '../types'

type Options = {
  motion: CanvasMotion
  items: readonly CanvasItem[]
  cameraRef: RefObject<Camera>
  gestureRef: RefObject<Gesture>
  /** Dragged items move in steps, so spring between them. */
  isDragStepped: boolean
  onZoomChange: (zoom: number) => void
  requestDraw: () => void
}

/**
 * Single centralized animation loop for the canvas. Steps all item and camera
 * springs together in lockstep and issues one redraw per frame.
 */
export function useCanvasMotion({
  motion,
  items,
  cameraRef,
  gestureRef,
  isDragStepped,
  onZoomChange,
  requestDraw,
}: Options) {
  const frameRef = useRef(0)

  const scheduleFrame = useCallback(() => {
    if (frameRef.current || !motion.isMoving()) return

    const tick = (now: number) => {
      frameRef.current = 0
      const { camera, isMoving } = motion.step(now)
      if (camera) {
        const zoomChanged = cameraRef.current.zoom !== camera.zoom
        cameraRef.current = camera
        if (zoomChanged) onZoomChange(camera.zoom)
      }
      requestDraw()
      if (isMoving) frameRef.current = requestAnimationFrame(tick)
    }

    frameRef.current = requestAnimationFrame(tick)
  }, [motion, cameraRef, onZoomChange, requestDraw])

  useLayoutEffect(() => {
    const { drag } = gestureRef.current
    const isDragging = drag?.mode === 'item' && drag.moved
    const config = prefersReducedMotion()
      ? null
      : isDragging
        ? isDragStepped
          ? SPRING_PRESETS.dragSnap
          : null
        : SPRING_PRESETS.layout

    motion.syncItems(items, config, performance.now())
    if (motion.isMoving()) scheduleFrame()
  }, [motion, items, gestureRef, isDragStepped, scheduleFrame])

  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = 0
    },
    [],
  )

  return scheduleFrame
}
