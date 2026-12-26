import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react'
import type { Point, Size } from '../geometry'
import {
  fitReadable,
  fitTo,
  panToReveal,
  screenToWorld,
  worldToScreen,
  type Camera,
} from './camera'
import { CanvasItemView } from './CanvasItemView'
import { toCanvasPoint } from './dom'
import { createGesture, type Gesture } from './gesture'
import type { GridStyle } from './grid'
import { useCamera } from './hooks/use-camera'
import { useCanvasKeyboard } from './hooks/use-canvas-keyboard'
import { useCanvasMotion } from './hooks/use-canvas-motion'
import {
  useCanvasPointer,
  type CanvasPointerEvents,
  type CanvasPointerExtensions,
} from './hooks/use-canvas-pointer'
import { useCanvasRenderer } from './hooks/use-canvas-renderer'
import { useCanvasWheel } from './hooks/use-canvas-wheel'
import { supportsHtmlInCanvas } from './html-in-canvas'
import { createCanvasMotion, type GetPosition } from './motion'
import type {
  CanvasHandle,
  CanvasItem,
  RegisterElement,
  ScrollMode,
} from './types'
import { UnsupportedNotice } from './UnsupportedNotice'
import { ZoomControls } from './ZoomControls'

const NO_IDS: ReadonlySet<string> = new Set()

type Props<Item extends CanvasItem> = CanvasPointerEvents &
  CanvasPointerExtensions & {
  ref?: Ref<CanvasHandle>
  /**
   * An item re-renders only when its object or `renderItem` changes. One whose
   * position changes glides there, unless it's being dragged.
   */
  items: readonly Item[]
  /**
   * The content ignores the pointer except where it sets
   * `pointer-events-auto`. Keep the function stable between renders.
   */
  renderItem: (item: Item) => ReactNode
  /** Items on top of the others. Keep the set stable between renders. */
  raisedIds?: ReadonlySet<string>
  /** Items drawn at reduced opacity without re-rendering item DOM. */
  dimmedIds?: ReadonlySet<string>
  /** Ephemeral world-coordinate overrides that spring in and back out cleanly. */
  positionOverrides?: ReadonlyMap<string, Point> | null
  /**
   * Where dragged items are, for a caller that leaves `items` alone until the
   * drop. They follow the pointer without springs, then glide to their place
   * in `items` when this is cleared.
   */
  dragOverrides?: ReadonlyMap<string, Point> | null
  /** Transparent space `renderItem` leaves around each item. */
  itemGutter?: number
  /** Dragging moves items in steps, so ease between them. */
  isDragStepped?: boolean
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
  /** Lightweight camera-change notification (does not trigger React re-renders). */
  onCameraChange?: (camera: Camera) => void
  /**
   * Draws between the grid and the items, in world coordinates. Use
   * `getPosition` for where an item is drawn, as it may be on its way.
   */
  drawUnderlay?: (
    ctx: CanvasRenderingContext2D,
    getPosition: GetPosition,
  ) => void
  /** Draws after all items and before the marquee, in world coordinates. */
  drawOverlay?: (
    ctx: CanvasRenderingContext2D,
    getPosition: GetPosition,
  ) => void
  /** Draws in CSS pixel space after resetting from the world transform. */
  drawScreenOverlay?: (
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    viewport: Size,
    getPosition: GetPosition,
  ) => void
  /** ToolbarButtons to show after the zoom controls. */
  toolbar?: ReactNode
}

export function InfiniteCanvas<Item extends CanvasItem>({
  ref,
  items,
  renderItem,
  raisedIds = NO_IDS,
  dimmedIds,
  positionOverrides,
  dragOverrides,
  itemGutter = 0,
  isDragStepped = false,
  grid = 'dots',
  scroll = 'pan',
  onKeyDown,
  onSpaceTap,
  onCameraChange,
  drawUnderlay,
  drawOverlay,
  drawScreenOverlay,
  toolbar,
  ...pointerEvents
}: Props<Item>) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const elementsRef = useRef(new Map<string, HTMLElement>())
  const itemsRef = useRef(items)
  const itemGutterRef = useRef(itemGutter)
  useLayoutEffect(() => {
    itemsRef.current = items
    itemGutterRef.current = itemGutter
  }, [items, itemGutter])
  const cameraRef = useRef<Camera>({ x: 0, y: 0, zoom: 1 })
  const gestureRef = useRef<Gesture>(createGesture())

  const [zoom, setZoom] = useState(1)
  const [motion] = useState(createCanvasMotion)
  const getPosition = useCallback<GetPosition>(
    (item) => motion.getPosition(item),
    [motion],
  )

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
    raisedIds,
    dimmedIds,
    itemGutter,
    grid,
    drawUnderlay,
    drawOverlay,
    drawScreenOverlay,
    getPosition,
  })
  const scheduleMotion = useCanvasMotion({
    motion,
    items,
    positionOverrides,
    dragOverrides,
    cameraRef,
    gestureRef,
    isDragStepped,
    onZoomChange: setZoom,
    onCameraChange,
    requestDraw,
  })
  const { setCamera, glideTo, zoomIn, zoomOut, resetZoom } = useCamera({
    canvasRef,
    cameraRef,
    motion,
    scheduleMotion,
    onZoomChange: setZoom,
    onCameraChange,
    requestDraw,
  })
  useCanvasWheel({ canvasRef, cameraRef, setCamera, scroll })
  const cancelActiveDrag = useCallback((): boolean => {
    const gesture = gestureRef.current
    const drag = gesture.drag
    if (!drag || !drag.moved) return false
    if (drag.mode !== 'item' && drag.mode !== 'handle') return false
    gesture.drag = null
    gesture.pointers.clear()
    updateCursor()
    requestDraw()
    if (drag.mode === 'item') pointerEvents.onItemDragCancel?.(drag.id)
    else pointerEvents.onWorldDragCancel?.(drag.id)
    return true
  }, [pointerEvents, requestDraw, updateCursor])

  useCanvasKeyboard({
    containerRef,
    cameraRef,
    gestureRef,
    setCamera,
    zoomIn,
    zoomOut,
    resetZoom,
    updateCursor,
    requestDraw,
    onCancelDrag: cancelActiveDrag,
    onKeyDown,
    onSpaceTap,
  })
  const pointerHandlers = useCanvasPointer({
    ...pointerEvents,
    cameraRef,
    gestureRef,
    items,
    getPosition,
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
      toScreen: (point) => worldToScreen(cameraRef.current, point),
      getViewportSize: () => {
        const canvas = canvasRef.current
        return canvas
          ? { width: canvas.clientWidth, height: canvas.clientHeight }
          : { width: 0, height: 0 }
      },
      getZoom: () => cameraRef.current.zoom,
      getCamera: () => cameraRef.current,
      setCamera,
      glideTo,
      getItemSize: (id) => {
        const element = elementsRef.current.get(id)
        return element
          ? { width: element.offsetWidth, height: element.offsetHeight }
          : null
      },
      getItemScreenRect: (id) => {
        const canvas = canvasRef.current
        const element = elementsRef.current.get(id)
        const item = itemsRef.current.find((candidate) => candidate.id === id)
        if (!canvas || !element || !item) return null
        if (!element.offsetWidth || !element.offsetHeight) return null
        const gutter = itemGutterRef.current
        const position = motion.getPosition(item)
        const camera = cameraRef.current
        const canvasRect = canvas.getBoundingClientRect()
        const screen = worldToScreen(camera, position)
        return {
          x: canvasRect.left + screen.x,
          y: canvasRect.top + screen.y,
          width: Math.max(0, element.offsetWidth - gutter * 2) * camera.zoom,
          height: Math.max(0, element.offsetHeight - gutter * 2) * camera.zoom,
        }
      },
      isGestureActive: () =>
        gestureRef.current.drag !== null || gestureRef.current.isSpaceHeld,
      resetZoom,
      reveal: (rect) => {
        const canvas = canvasRef.current!
        const camera = panToReveal(cameraRef.current, rect, {
          width: canvas.clientWidth,
          height: canvas.clientHeight,
        })
        if (camera !== cameraRef.current) glideTo(camera)
      },
      fit: (rect, { instant = false } = {}) => {
        const canvas = canvasRef.current!
        const camera = fitTo(rect, {
          width: canvas.clientWidth,
          height: canvas.clientHeight,
        })
        if (instant) setCamera(camera)
        else glideTo(camera)
      },
      fitReadable: (rect, options = {}) => {
        const canvas = canvasRef.current!
        const camera = fitReadable(
          rect,
          { width: canvas.clientWidth, height: canvas.clientHeight },
          options,
        )
        if (options.instant) setCamera(camera)
        else glideTo(camera)
      },
      requestDraw,
    }),
    [motion, requestDraw, resetZoom, setCamera, glideTo],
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
            isRaised={raisedIds.has(item.id)}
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
