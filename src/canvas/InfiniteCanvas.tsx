import {
  useCallback,
  useImperativeHandle,
  useRef,
  type ReactNode,
  type Ref,
} from 'react'
import { panToReveal, screenToWorld, type Camera } from './camera'
import { CanvasItemView } from './CanvasItemView'
import { toCanvasPoint } from './dom'
import { createGesture, type Gesture } from './gesture'
import type { GridStyle } from './grid'
import { useCamera } from './hooks/use-camera'
import { useCanvasKeyboard } from './hooks/use-canvas-keyboard'
import {
  useCanvasPointer,
  type CanvasPointerEvents,
} from './hooks/use-canvas-pointer'
import { useCanvasRenderer } from './hooks/use-canvas-renderer'
import { useCanvasWheel } from './hooks/use-canvas-wheel'
import { supportsHtmlInCanvas } from './html-in-canvas'
import type {
  CanvasHandle,
  CanvasItem,
  RegisterElement,
  ScrollMode,
} from './types'
import { UnsupportedNotice } from './UnsupportedNotice'
import { ZoomControls } from './ZoomControls'

type Props<Item extends CanvasItem> = CanvasPointerEvents & {
  ref?: Ref<CanvasHandle>
  /** An item re-renders only when its object or `renderItem` changes. */
  items: readonly Item[]
  /**
   * The content ignores the pointer except where it sets
   * `pointer-events-auto`. Keep the function stable between renders.
   */
  renderItem: (item: Item) => ReactNode
  /** Transparent space `renderItem` leaves around each item. */
  itemGutter?: number
  grid?: GridStyle
  /** Ctrl or Cmd always zooms, and Shift always pans. */
  scroll?: ScrollMode
  /**
   * Keys not aimed at a control or overlay, except zoom shortcuts. Call
   * preventDefault to stop the canvas from handling the key too.
   */
  onKeyDown?: (event: KeyboardEvent) => void
  /** Space pressed and released without dragging, which would pan. */
  onSpaceTap?: () => void
  /** Draws between the grid and the items, in world coordinates. */
  drawUnderlay?: (ctx: CanvasRenderingContext2D) => void
  /** ToolbarButtons to show after the zoom controls. */
  toolbar?: ReactNode
}

export function InfiniteCanvas<Item extends CanvasItem>({
  ref,
  items,
  renderItem,
  itemGutter = 0,
  grid = 'dots',
  scroll = 'pan',
  onKeyDown,
  onSpaceTap,
  drawUnderlay,
  toolbar,
  ...pointerEvents
}: Props<Item>) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const elementsRef = useRef(new Map<string, HTMLElement>())
  const cameraRef = useRef<Camera>({ x: 0, y: 0, zoom: 1 })
  const gestureRef = useRef<Gesture>(createGesture())

  const registerElement = useCallback<RegisterElement>((id, element) => {
    const elements = elementsRef.current
    elements.set(id, element)
    return () => {
      elements.delete(id)
    }
  }, [])

  const updateCursor = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { drag, isSpaceHeld } = gestureRef.current
    canvas.style.cursor =
      drag?.moved && drag.mode !== 'marquee'
        ? 'grabbing'
        : isSpaceHeld
          ? 'grab'
          : ''
  }, [])

  const requestDraw = useCanvasRenderer({
    canvasRef,
    elementsRef,
    cameraRef,
    gestureRef,
    items,
    itemGutter,
    grid,
    drawUnderlay,
  })
  const { zoom, setCamera, zoomIn, zoomOut, resetZoom } = useCamera({
    canvasRef,
    cameraRef,
    requestDraw,
  })
  useCanvasWheel({ canvasRef, cameraRef, setCamera, scroll })
  useCanvasKeyboard({
    containerRef,
    cameraRef,
    gestureRef,
    setCamera,
    zoomIn,
    zoomOut,
    resetZoom,
    updateCursor,
    onKeyDown,
    onSpaceTap,
  })
  const pointerHandlers = useCanvasPointer({
    ...pointerEvents,
    cameraRef,
    gestureRef,
    items,
    setCamera,
    requestDraw,
    updateCursor,
  })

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
        const camera = panToReveal(cameraRef.current, rect, {
          width: canvas.clientWidth,
          height: canvas.clientHeight,
        })
        if (camera !== cameraRef.current) setCamera(camera)
      },
      requestDraw,
    }),
    [requestDraw, setCamera],
  )

  return (
    <div ref={containerRef} className="fixed inset-0 overflow-clip">
      <canvas
        ref={canvasRef}
        content="drawable"
        aria-label="Canvas"
        className="absolute inset-0 size-full touch-none select-none"
        {...pointerHandlers}
      >
        {items.map((item) => (
          <CanvasItemView
            key={item.id}
            item={item}
            renderItem={renderItem}
            registerElement={registerElement}
          />
        ))}
      </canvas>

      {!supportsHtmlInCanvas && <UnsupportedNotice />}

      <div className="absolute right-4 bottom-4 flex items-center divide-x divide-border border border-border bg-surface">
        <ZoomControls
          zoom={zoom}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onReset={resetZoom}
        />
        {toolbar}
      </div>
    </div>
  )
}
