import {
  useCallback,
  useLayoutEffect,
  useState,
  type RefObject,
} from 'react'
import { zoomTo, type Camera } from '../camera'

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

  const setCamera = useCallback(
    (camera: Camera) => {
      cameraRef.current = camera
      setZoom(camera.zoom)
      requestDraw()
    },
    [cameraRef, requestDraw],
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

  return { zoom, setCamera, zoomIn, zoomOut, resetZoom }
}
