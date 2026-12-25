import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { Button } from '../components/ui/button'
import { MinusIcon, PlusIcon } from '../components/ui/icons'
import { Tooltip } from '../components/ui/tooltip'
import {
  panBy,
  screenToWorld,
  zoomTo,
  type Camera,
  type Point,
  type Rect,
} from './camera'
import { supportsHtmlInCanvas } from './html-in-canvas'

export type CanvasItem = {
  id: string
  /** World coordinates of the top-left corner. */
  x: number
  y: number
  content: ReactNode
}

export type CanvasHandle = {
  toWorld: (event: { clientX: number; clientY: number }) => Point
  getZoom: () => number
  /** Layout size in world units, or null before the item is mounted. */
  getItemSize: (id: string) => { width: number; height: number } | null
  /** Pans just enough to bring a world rect into view. */
  reveal: (rect: Rect) => void
  requestDraw: () => void
}

type Props = {
  ref?: Ref<CanvasHandle>
  items: CanvasItem[]
  onItemMove: (id: string, x: number, y: number) => void
  /** `additive` means Shift, Ctrl or Cmd is held, to extend a selection. */
  onItemPress?: (id: string, additive: boolean) => void
  /** A press released without dragging. */
  onItemClick?: (id: string, additive: boolean) => void
  /** Points and rects are in world coordinates. */
  onBackgroundClick?: (point: Point, additive: boolean) => void
  /** Dragging the background draws a selection box. */
  onMarqueeStart?: (additive: boolean) => void
  onMarqueeChange?: (rect: Rect) => void
  onDoubleClick?: (itemId: string | null, point: Point) => void
  /**
   * Keys not aimed at a control or overlay, except zoom shortcuts. Call
   * preventDefault to stop the canvas from handling the key too.
   */
  onKeyDown?: (event: KeyboardEvent) => void
  /** Space pressed and released without dragging, which would pan. */
  onSpaceTap?: () => void
  /** Draws between the grid and the items, in world coordinates. */
  drawUnderlay?: (ctx: CanvasRenderingContext2D) => void
}

type Drag = {
  start: Point
  /** False until the pointer passes DRAG_THRESHOLD, so clicks don't nudge. */
  moved: boolean
} & (
  | { mode: 'pan' }
  /** `grab` is the pointer's world offset from the item's origin. */
  | { mode: 'item'; id: string; grab: Point }
  /** `origin` is in world coordinates, so it holds still while scrolling. */
  | { mode: 'marquee'; origin: Point }
)

const DRAG_THRESHOLD = 3
const REVEAL_MARGIN = 48
const ZOOM_STEP = 1.25
const ARROW_PAN = 64
const GRID_SIZE = 24
const MIN_GRID_SPACING = 16
/** Targets that handle their own pointer and keyboard input. */
const INTERACTIVE = [
  'a',
  'button',
  'input',
  'label',
  'select',
  'textarea',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="tab"]',
  '[data-canvas-interactive]',
].join()

export function InfiniteCanvas({
  ref,
  items,
  onItemMove,
  onItemPress,
  onItemClick,
  onBackgroundClick,
  onMarqueeStart,
  onMarqueeChange,
  onDoubleClick,
  onKeyDown: onKeyDownProp,
  onSpaceTap,
  drawUnderlay,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const elementsRef = useRef(new Map<string, HTMLElement>())
  const itemsRef = useRef(items)
  const drawUnderlayRef = useRef(drawUnderlay)
  const onKeyDownRef = useRef(onKeyDownProp)
  const onSpaceTapRef = useRef(onSpaceTap)
  // The camera lives in a ref so panning doesn't re-render React.
  const cameraRef = useRef<Camera>({ x: 0, y: 0, zoom: 1 })
  const sizeRef = useRef({ width: 0, height: 0 })
  const frameRef = useRef(0)
  const pointersRef = useRef(new Map<number, Point>())
  const dragRef = useRef<Drag | null>(null)
  /** Item under the last press; null is the background, undefined a pan. */
  const pressRef = useRef<string | null | undefined>(undefined)
  const spaceRef = useRef(false)
  const isSpaceTapRef = useRef(false)
  const [zoom, setZoom] = useState(1)

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    // Resizing clears the canvas, so do it only right before redrawing.
    const { width, height } = sizeRef.current
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    if (!width || !height) return

    const camera = cameraRef.current
    const scaleX = width / canvas.clientWidth
    const scaleY = height / canvas.clientHeight

    ctx.reset()
    ctx.scale(scaleX, scaleY)
    drawGrid(
      ctx,
      camera,
      canvas.clientWidth,
      canvas.clientHeight,
      getComputedStyle(canvas).getPropertyValue('--color-grid'),
    )

    ctx.translate(camera.x, camera.y)
    ctx.scale(camera.zoom, camera.zoom)
    ctx.save()
    drawUnderlayRef.current?.(ctx)
    ctx.restore()

    for (const { id, x, y } of itemsRef.current) {
      if (!supportsHtmlInCanvas) break
      const element = elementsRef.current.get(id)
      if (!element?.offsetWidth || !element.offsetHeight) continue
      // The browser also applies this transform to hit testing, so events
      // land on the element where it's drawn.
      ctx.drawElementImage(
        element,
        x,
        y,
        element.offsetWidth,
        element.offsetHeight,
      )
    }

    const drag = dragRef.current
    const [pointer] = pointersRef.current.values()
    if (drag?.mode === 'marquee' && drag.moved && pointer) {
      const box = rectBetween(drag.origin, screenToWorld(camera, pointer))
      const color = getComputedStyle(canvas).getPropertyValue(
        '--color-foreground',
      )
      ctx.fillStyle = color
      ctx.strokeStyle = color
      ctx.lineWidth = 1 / camera.zoom
      ctx.globalAlpha = 0.06
      ctx.fillRect(box.x, box.y, box.width, box.height)
      ctx.globalAlpha = 0.5
      ctx.strokeRect(box.x, box.y, box.width, box.height)
    }
  }, [])

  const requestDraw = useCallback(() => {
    if (supportsHtmlInCanvas) {
      canvasRef.current?.requestPaint()
    } else {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = requestAnimationFrame(draw)
    }
  }, [draw])

  const setCamera = useCallback(
    (camera: Camera) => {
      cameraRef.current = camera
      setZoom(camera.zoom)
      requestDraw()
    },
    [requestDraw],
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
    [setCamera],
  )

  const updateCursor = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const drag = dragRef.current
    canvas.style.cursor =
      drag?.moved && drag.mode !== 'marquee'
        ? 'grabbing'
        : spaceRef.current
          ? 'grab'
          : ''
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      toWorld: (event) =>
        screenToWorld(
          cameraRef.current,
          toCanvasPoint(canvasRef.current!, event),
        ),
      getZoom: () => cameraRef.current.zoom,
      getItemSize: (id) => {
        const element = elementsRef.current.get(id)
        return element
          ? { width: element.offsetWidth, height: element.offsetHeight }
          : null
      },
      reveal: (rect) => {
        const canvas = canvasRef.current!
        const camera = cameraRef.current
        const dx = revealOffset(
          rect.x * camera.zoom + camera.x,
          rect.width * camera.zoom,
          canvas.clientWidth,
        )
        const dy = revealOffset(
          rect.y * camera.zoom + camera.y,
          rect.height * camera.zoom,
          canvas.clientHeight,
        )
        if (dx || dy) setCamera(panBy(camera, dx, dy))
      },
      requestDraw,
    }),
    [requestDraw, setCamera],
  )

  // Start with the world origin in the middle of the screen.
  useLayoutEffect(() => {
    const canvas = canvasRef.current!
    cameraRef.current = {
      x: Math.round(canvas.clientWidth / 2),
      y: Math.round(canvas.clientHeight / 2),
      zoom: 1,
    }
  }, [])

  useLayoutEffect(() => {
    onKeyDownRef.current = onKeyDownProp
    onSpaceTapRef.current = onSpaceTap
  }, [onKeyDownProp, onSpaceTap])

  useLayoutEffect(() => {
    itemsRef.current = items
    drawUnderlayRef.current = drawUnderlay
    requestDraw()
  }, [items, drawUnderlay, requestDraw])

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

    // React's wheel listeners are passive, and we need preventDefault.
    const onWheel = (event: WheelEvent) => {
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
      if (event.ctrlKey || event.metaKey) {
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
    }

    canvas.addEventListener('paint', draw)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frameRef.current)
      canvas.removeEventListener('paint', draw)
      canvas.removeEventListener('wheel', onWheel)
    }
  }, [draw, requestDraw, setCamera])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Leave keys pressed in dialogs, menus and other overlays alone.
      const target = event.target as Node
      if (
        event.defaultPrevented ||
        (target !== document.body && !containerRef.current?.contains(target))
      ) {
        return
      }

      if (event.ctrlKey || event.metaKey) {
        if (event.key === '=' || event.key === '+') {
          zoomFromCenter((z) => z * ZOOM_STEP)
        } else if (event.key === '-') {
          zoomFromCenter((z) => z / ZOOM_STEP)
        } else if (event.key === '0') {
          zoomFromCenter(() => 1)
        } else {
          if (!isInteractive(event.target)) onKeyDownRef.current?.(event)
          return
        }
        event.preventDefault()
        return
      }

      if (event.altKey || isInteractive(event.target)) return
      onKeyDownRef.current?.(event)
      if (event.defaultPrevented) return

      const camera = cameraRef.current
      if (event.code === 'Space') {
        if (!event.repeat) isSpaceTapRef.current = true
        spaceRef.current = true
        updateCursor()
      } else if (event.key === 'ArrowLeft') {
        setCamera(panBy(camera, ARROW_PAN, 0))
      } else if (event.key === 'ArrowRight') {
        setCamera(panBy(camera, -ARROW_PAN, 0))
      } else if (event.key === 'ArrowUp') {
        setCamera(panBy(camera, 0, ARROW_PAN))
      } else if (event.key === 'ArrowDown') {
        setCamera(panBy(camera, 0, -ARROW_PAN))
      } else {
        return
      }
      event.preventDefault()
    }
    const releaseSpace = () => {
      spaceRef.current = false
      updateCursor()
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return
      const isTap = spaceRef.current && isSpaceTapRef.current
      releaseSpace()
      if (isTap) onSpaceTapRef.current?.()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', releaseSpace)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', releaseSpace)
    }
  }, [setCamera, updateCursor, zoomFromCenter])

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    const forcePan = event.button === 1 || spaceRef.current
    isSpaceTapRef.current = false
    if (event.button !== 0 && event.button !== 1) return
    // React also bubbles events here from popups that items render in portals.
    if (!event.currentTarget.contains(event.target as Node)) return
    // Leave controls inside items usable.
    if (!forcePan && isInteractive(event.target)) return
    if (event.button === 1) event.preventDefault() // No autoscroll

    const canvas = event.currentTarget
    const point = toCanvasPoint(canvas, event)
    canvas.setPointerCapture(event.pointerId)
    pointersRef.current.set(event.pointerId, point)

    const id = (event.target as Element).closest<HTMLElement>('[data-item-id]')
      ?.dataset.itemId
    const item = items.find((candidate) => candidate.id === id)
    const isFirst = pointersRef.current.size === 1
    pressRef.current = forcePan || !isFirst ? undefined : (item?.id ?? null)

    const world = screenToWorld(cameraRef.current, point)
    if (forcePan || !isFirst) {
      dragRef.current = { mode: 'pan', start: point, moved: !isFirst }
      requestDraw() // Clears the marquee if a second finger ended it.
    } else if (item) {
      dragRef.current = {
        mode: 'item',
        id: item.id,
        grab: { x: world.x - item.x, y: world.y - item.y },
        start: point,
        moved: false,
      }
      onItemPress?.(item.id, isAdditive(event))
    } else {
      dragRef.current = {
        mode: 'marquee',
        origin: world,
        start: point,
        moved: false,
      }
    }
    updateCursor()
  }

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const pointers = pointersRef.current
    const previous = pointers.get(event.pointerId)
    const drag = dragRef.current
    if (!previous || !drag) return
    const point = toCanvasPoint(event.currentTarget, event)
    const camera = cameraRef.current

    if (!drag.moved) {
      if (distance(point, drag.start) < DRAG_THRESHOLD) return
      drag.moved = true
      updateCursor()
      if (drag.mode === 'marquee') onMarqueeStart?.(isAdditive(event))
    }

    if (drag.mode === 'item') {
      const world = screenToWorld(camera, point)
      onItemMove(drag.id, world.x - drag.grab.x, world.y - drag.grab.y)
    } else if (drag.mode === 'marquee') {
      onMarqueeChange?.(rectBetween(drag.origin, screenToWorld(camera, point)))
      requestDraw()
    } else if (pointers.size === 2) {
      // Pinch: follow the midpoint, zoom by the change in distance.
      const other = [...pointers].find(([id]) => id !== event.pointerId)![1]
      const from = midpoint(previous, other)
      const to = midpoint(point, other)
      const ratio =
        distance(point, other) / Math.max(1, distance(previous, other))
      setCamera(
        zoomTo(
          panBy(camera, to.x - from.x, to.y - from.y),
          camera.zoom * ratio,
          to,
        ),
      )
    } else if (pointers.size === 1) {
      setCamera(panBy(camera, point.x - previous.x, point.y - previous.y))
    }
    pointers.set(event.pointerId, point)
  }

  const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current
    if (!pointersRef.current.has(event.pointerId) || !drag || drag.moved) return
    if (drag.mode === 'item') {
      onItemClick?.(drag.id, isAdditive(event))
    } else if (drag.mode === 'marquee') {
      onBackgroundClick?.(drag.origin, isAdditive(event))
    }
  }

  // Also fires after pointerup and pointercancel.
  const onLostPointerCapture = (event: PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(event.pointerId)
    const [remaining] = pointersRef.current.values()
    dragRef.current = remaining
      ? { mode: 'pan', start: remaining, moved: true }
      : null
    updateCursor()
    requestDraw()
  }

  return (
    <div ref={containerRef} className="fixed inset-0 overflow-clip">
      <canvas
        ref={canvasRef}
        content="drawable"
        aria-label="Canvas"
        className="absolute inset-0 size-full touch-none select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={(event) => {
          if (isInteractive(event.target)) return
          // Pointer capture hides the item from this event, so use the press.
          if (pressRef.current === undefined) return
          onDoubleClick?.(
            pressRef.current,
            screenToWorld(
              cameraRef.current,
              toCanvasPoint(event.currentTarget, event),
            ),
          )
        }}
      >
        {items.map((item) => (
          <div
            key={item.id}
            ref={(element) => {
              const elements = elementsRef.current
              if (element) elements.set(item.id, element)
              return () => {
                elements.delete(item.id)
              }
            }}
            drawable=""
            data-item-id={item.id}
            className="w-max"
          >
            {item.content}
          </div>
        ))}
      </canvas>

      {!supportsHtmlInCanvas && (
        <p
          role="status"
          className="absolute top-6 left-1/2 -translate-x-1/2 border border-border bg-surface px-4 py-3 text-sm text-muted"
        >
          This browser can’t show HTML in the canvas. Use Chrome 157 or later.
        </p>
      )}

      <div className="absolute right-6 bottom-6 flex items-center divide-x divide-border border border-border bg-surface">
        <ZoomButton
          label="Zoom out"
          onClick={() => zoomFromCenter((z) => z / ZOOM_STEP)}
        >
          <MinusIcon />
        </ZoomButton>
        <ZoomButton
          label="Reset zoom to 100%"
          className="w-16 font-normal tabular-nums"
          onClick={() => zoomFromCenter(() => 1)}
        >
          {Math.round(zoom * 100)}%
        </ZoomButton>
        <ZoomButton
          label="Zoom in"
          onClick={() => zoomFromCenter((z) => z * ZOOM_STEP)}
        >
          <PlusIcon />
        </ZoomButton>
      </div>
    </div>
  )
}

function ZoomButton({
  label,
  className,
  onClick,
  children,
}: {
  label: string
  className?: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip label={label}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        className={className}
        // Keep mouse clicks from taking focus, so Space and arrows still pan.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClick}
      >
        {children}
      </Button>
    </Tooltip>
  )
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  width: number,
  height: number,
  color: string,
) {
  // Drop every other dot as you zoom out, so the grid never gets dense.
  let spacing = GRID_SIZE * camera.zoom
  while (spacing < MIN_GRID_SPACING) spacing *= 2

  const offset = (value: number) => ((value % spacing) + spacing) % spacing
  ctx.beginPath()
  for (let x = offset(camera.x); x < width; x += spacing) {
    for (let y = offset(camera.y); y < height; y += spacing) {
      ctx.rect(x - 0.75, y - 0.75, 1.5, 1.5)
    }
  }
  ctx.fillStyle = color
  ctx.fill()
}

function toCanvasPoint(
  canvas: HTMLCanvasElement,
  event: { clientX: number; clientY: number },
): Point {
  const rect = canvas.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

function isAdditive(event: PointerEvent) {
  return event.shiftKey || event.ctrlKey || event.metaKey
}

function rectBetween(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  }
}

/** How far to pan along one axis so a span fits inside the view. */
function revealOffset(start: number, length: number, viewport: number) {
  const end = start + length
  if (start < REVEAL_MARGIN) return REVEAL_MARGIN - start
  if (end > viewport - REVEAL_MARGIN) {
    // Keep the start visible when the span is longer than the view.
    return Math.max(viewport - REVEAL_MARGIN - end, REVEAL_MARGIN - start)
  }
  return 0
}

function isInteractive(target: EventTarget | null) {
  return target instanceof Element && target.closest(INTERACTIVE) !== null
}

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
