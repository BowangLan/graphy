import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from 'react'
import type { Camera } from '../camera'
import { getMarquee, type Gesture } from '../gesture'
import { drawGrid, type GridStyle } from '../grid'
import { supportsHtmlInCanvas } from '../html-in-canvas'
import { drawMarquee } from '../marquee'
import type { CanvasItem } from '../types'

type Scene = {
  items: readonly CanvasItem[]
  itemGutter: number
  grid: GridStyle
  drawUnderlay?: (ctx: CanvasRenderingContext2D) => void
}

type Options = Scene & {
  canvasRef: RefObject<HTMLCanvasElement | null>
  elementsRef: RefObject<Map<string, HTMLElement>>
  cameraRef: RefObject<Camera>
  gestureRef: RefObject<Gesture>
}

/** Draws the canvas when the scene or its size changes, or when asked to. */
export function useCanvasRenderer({
  canvasRef,
  elementsRef,
  cameraRef,
  gestureRef,
  items,
  itemGutter,
  grid,
  drawUnderlay,
}: Options) {
  const sceneRef = useRef<Scene>({ items, itemGutter, grid, drawUnderlay })
  const sizeRef = useRef({ width: 0, height: 0 })
  const frameRef = useRef(0)

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    // Resizing clears the canvas, so do it only right before redrawing.
    const { width, height } = sizeRef.current
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    if (!width || !height) return

    const scene = sceneRef.current
    const camera = cameraRef.current
    const style = getComputedStyle(canvas)

    ctx.reset()
    ctx.scale(width / canvas.clientWidth, height / canvas.clientHeight)
    drawGrid(
      ctx,
      scene.grid,
      camera,
      canvas.clientWidth,
      canvas.clientHeight,
      style.getPropertyValue('--color-grid'),
    )

    ctx.translate(camera.x, camera.y)
    ctx.scale(camera.zoom, camera.zoom)
    ctx.save()
    scene.drawUnderlay?.(ctx)
    ctx.restore()

    if (supportsHtmlInCanvas) {
      for (const { id, x, y } of scene.items) {
        const element = elementsRef.current.get(id)
        if (!element?.offsetWidth || !element.offsetHeight) continue
        // The browser also applies this transform to hit testing, so events
        // land on the element where it's drawn.
        ctx.drawElementImage(
          element,
          x - scene.itemGutter,
          y - scene.itemGutter,
          element.offsetWidth,
          element.offsetHeight,
        )
      }
    }

    const marquee = getMarquee(gestureRef.current, camera)
    if (marquee) {
      const color = style.getPropertyValue('--color-foreground')
      drawMarquee(ctx, marquee, camera.zoom, color)
    }
  }, [canvasRef, elementsRef, cameraRef, gestureRef])

  const requestDraw = useCallback(() => {
    if (supportsHtmlInCanvas) {
      canvasRef.current?.requestPaint()
    } else {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = requestAnimationFrame(draw)
    }
  }, [canvasRef, draw])

  useLayoutEffect(() => {
    sceneRef.current = { items, itemGutter, grid, drawUnderlay }
    requestDraw()
  }, [items, itemGutter, grid, drawUnderlay, requestDraw])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const observer = new ResizeObserver(([entry]) => {
      const device = entry.devicePixelContentBoxSize?.[0]
      sizeRef.current = {
        width:
          device?.inlineSize ??
          Math.round(entry.contentRect.width * devicePixelRatio),
        height:
          device?.blockSize ??
          Math.round(entry.contentRect.height * devicePixelRatio),
      }
      requestDraw()
    })
    try {
      observer.observe(canvas, { box: 'device-pixel-content-box' })
    } catch {
      observer.observe(canvas) // Safari
    }

    canvas.addEventListener('paint', draw)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frameRef.current)
      canvas.removeEventListener('paint', draw)
    }
  }, [canvasRef, draw, requestDraw])

  return requestDraw
}
