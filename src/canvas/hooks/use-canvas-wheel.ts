import { useEffect, type RefObject } from 'react'
import { useEventCallback } from '../../hooks/use-event-callback'
import { panBy, zoomTo, type Camera } from '../camera'
import { toCanvasPoint } from '../dom'
import type { ScrollMode } from '../types'

type Options = {
  canvasRef: RefObject<HTMLCanvasElement | null>
  cameraRef: RefObject<Camera>
  setCamera: (camera: Camera) => void
  scroll: ScrollMode
}

/** Pans or zooms on scroll. Ctrl or Cmd always zooms, and Shift always pans. */
export function useCanvasWheel({
  canvasRef,
  cameraRef,
  setCamera,
  scroll,
}: Options) {
  const onWheel = useEventCallback((event: WheelEvent) => {
    const canvas = canvasRef.current
    if (!canvas) return
    event.preventDefault()
    const unit =
      event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? canvas.clientHeight
          : 1
    const dx = event.deltaX * unit
    const dy = event.deltaY * unit
    const camera = cameraRef.current
    // Trackpad pinches arrive as wheel events with ctrlKey set.
    const isZoom =
      event.ctrlKey || event.metaKey || (scroll === 'zoom' && !event.shiftKey)
    if (isZoom) {
      // Clamped so one mouse-wheel notch isn't a huge jump.
      const delta = Math.max(-25, Math.min(25, dy))
      setCamera(
        zoomTo(
          camera,
          camera.zoom * Math.exp(-delta * 0.01),
          toCanvasPoint(canvas, event),
        ),
      )
    } else {
      setCamera(panBy(camera, -dx, -dy))
    }
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    // React's wheel listeners are passive, and we need preventDefault.
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [canvasRef, onWheel])
}
