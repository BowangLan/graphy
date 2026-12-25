import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react'
import { mixCameras, zoomTo, type Camera } from '../camera'
import { easeOut, MOVE_MS, prefersReducedMotion } from '../motion'

const ZOOM_STEP = 1.25

type Options = {
  canvasRef: RefObject<HTMLCanvasElement | null>
  /** The camera lives in a ref so panning doesn't re-render React. */
  cameraRef: RefObject<Camera>
  requestDraw: () => void
}

/** Moves the camera. None of the functions change identity. */
export function useCamera({ canvasRef, cameraRef, requestDraw }: Options) {
  const [zoom, setZoom] = useState(1)

  const frameRef = useRef(0)

  const applyCamera = useCallback(
    (camera: Camera) => {
      cameraRef.current = camera
      setZoom(camera.zoom)
      requestDraw()
    },
    [cameraRef, requestDraw],
  )

  /** Also stops `glideTo`, so any input takes over from it. */
  const setCamera = useCallback(
    (camera: Camera) => {
      cancelAnimationFrame(frameRef.current)
      applyCamera(camera)
    },
    [applyCamera],
  )

  /** Eases to a camera, in step with items that start moving now. */
  const glideTo = useCallback(
    (camera: Camera) => {
      if (prefersReducedMotion()) {
        setCamera(camera)
        return
      }
      cancelAnimationFrame(frameRef.current)
      const from = cameraRef.current
      const start = performance.now()
      const tick = () => {
        const progress = Math.min(1, (performance.now() - start) / MOVE_MS)
        applyCamera(mixCameras(from, camera, easeOut(progress)))
        if (progress < 1) frameRef.current = requestAnimationFrame(tick)
      }
      frameRef.current = requestAnimationFrame(tick)
    },
    [cameraRef, applyCamera, setCamera],
  )

  useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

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

  return { zoom, setCamera, glideTo, zoomIn, zoomOut, resetZoom }
}
