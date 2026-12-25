import { useCallback, useLayoutEffect, type RefObject } from 'react'
import { zoomTo, type Camera } from '../camera'
import {
  prefersReducedMotion,
  SPRING_PRESETS,
  type CanvasMotion,
} from '../motion'

const ZOOM_STEP = 1.25

type Options = {
  canvasRef: RefObject<HTMLCanvasElement | null>
  /** The camera lives in a ref so panning doesn't re-render React. */
  cameraRef: RefObject<Camera>
  motion: CanvasMotion
  scheduleMotion: () => void
  onZoomChange: (zoom: number) => void
  requestDraw: () => void
}

/** Moves the camera. None of the functions change identity. */
export function useCamera({
  canvasRef,
  cameraRef,
  motion,
  scheduleMotion,
  onZoomChange,
  requestDraw,
}: Options) {
  /** Stops any camera spring and applies immediately, so direct input wins. */
  const setCamera = useCallback(
    (camera: Camera) => {
      motion.stopCamera()
      const zoomChanged = cameraRef.current.zoom !== camera.zoom
      cameraRef.current = camera
      if (zoomChanged) onZoomChange(camera.zoom)
      requestDraw()
    },
    [cameraRef, motion, onZoomChange, requestDraw],
  )

  /** Springs the camera to a target, in lockstep with any moving items. */
  const glideTo = useCallback(
    (camera: Camera) => {
      if (prefersReducedMotion()) {
        setCamera(camera)
        return
      }
      motion.setCameraTarget(
        cameraRef.current,
        camera,
        SPRING_PRESETS.camera,
        performance.now(),
      )
      scheduleMotion()
    },
    [cameraRef, motion, scheduleMotion, setCamera],
  )

  const zoomFromCenter = useCallback(
    (getZoom: (zoom: number) => number) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const camera = cameraRef.current
      setCamera(
        zoomTo(camera, getZoom(camera.zoom), {
          x: canvas.clientWidth / 2,
          y: canvas.clientHeight / 2,
        }),
      )
    },
    [canvasRef, cameraRef, setCamera],
  )

  const zoomIn = useCallback(
    () => zoomFromCenter((z) => z * ZOOM_STEP),
    [zoomFromCenter],
  )
  const zoomOut = useCallback(
    () => zoomFromCenter((z) => z / ZOOM_STEP),
    [zoomFromCenter],
  )
  const resetZoom = useCallback(() => zoomFromCenter(() => 1), [zoomFromCenter])

  // Start with the world origin in the middle of the screen.
  useLayoutEffect(() => {
    const canvas = canvasRef.current!
    cameraRef.current = {
      x: Math.round(canvas.clientWidth / 2),
      y: Math.round(canvas.clientHeight / 2),
      zoom: 1,
    }
  }, [canvasRef, cameraRef])

  return { setCamera, glideTo, zoomIn, zoomOut, resetZoom }
}
