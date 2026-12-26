import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from 'react'
import type { Point } from '../../geometry'
import { useEventCallback } from '../../hooks/use-event-callback'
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
  positionOverrides?: ReadonlyMap<string, Point> | null
  dragOverrides?: ReadonlyMap<string, Point> | null
  cameraRef: RefObject<Camera>
  gestureRef: RefObject<Gesture>
  /** Dragged items move in steps, so spring between them. */
  isDragStepped: boolean
  onZoomChange: (zoom: number) => void
  onCameraChange?: (camera: Camera) => void
  requestDraw: () => void
}

/**
 * Single centralized animation loop for the canvas. Steps all item and camera
 * springs together in lockstep and issues one redraw per frame.
 */
export function useCanvasMotion({
  motion,
  items,
  positionOverrides,
  dragOverrides,
  cameraRef,
  gestureRef,
  isDragStepped,
  onZoomChange,
  onCameraChange,
  requestDraw,
}: Options) {
  const frameRef = useRef(0)
  const notifyCameraChange = useEventCallback((camera: Camera) => {
    onCameraChange?.(camera)
  })

  const scheduleFrame = useCallback(() => {
    if (frameRef.current || !motion.isMoving()) return

    const tick = (now: number) => {
      frameRef.current = 0
      const { camera, isMoving } = motion.step(now)
      if (camera) {
        const zoomChanged = cameraRef.current.zoom !== camera.zoom
        cameraRef.current = camera
        if (zoomChanged) onZoomChange(camera.zoom)
        notifyCameraChange(camera)
      }
      requestDraw()
      if (isMoving) frameRef.current = requestAnimationFrame(tick)
    }

    frameRef.current = requestAnimationFrame(tick)
  }, [motion, cameraRef, onZoomChange, notifyCameraChange, requestDraw])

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

  useLayoutEffect(() => {
    const config = prefersReducedMotion() ? null : SPRING_PRESETS.layout
    motion.setOverrides(positionOverrides ?? null, config, performance.now())
    if (motion.isMoving()) scheduleFrame()
    else requestDraw()
  }, [motion, positionOverrides, scheduleFrame, requestDraw])

  useLayoutEffect(() => {
    const isReduced = prefersReducedMotion()
    motion.setDragOverrides(
      dragOverrides ?? null,
      isDragStepped && !isReduced ? SPRING_PRESETS.dragSnap : null,
      isReduced ? null : SPRING_PRESETS.layout,
      performance.now(),
    )
    if (motion.isMoving()) scheduleFrame()
    // The canvas repaints for new items by itself, but not for a new position.
    requestDraw()
  }, [motion, dragOverrides, isDragStepped, scheduleFrame, requestDraw])

  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = 0
    },
    [],
  )

  return scheduleFrame
}
