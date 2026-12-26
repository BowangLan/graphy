import type { MouseEvent, PointerEvent, RefObject } from 'react'
import type { Point, Rect } from '../../geometry'
import { panBy, screenToWorld, zoomTo, type Camera } from '../camera'
import {
  isAdditive,
  isEditable,
  isInteractive,
  toCanvasPoint,
} from '../dom'
import {
  distance,
  midpoint,
  rectBetween,
  type Drag,
  type Gesture,
} from '../gesture'
import type { GetPosition } from '../motion'
import type { CanvasItem } from '../types'

const DRAG_THRESHOLD = 3

/** `additive` means Shift, Ctrl or Cmd is held, to extend a selection. */
export type CanvasPointerEvents = {
  onItemMove: (id: string, x: number, y: number) => void
  /**
   * The mouse or pen moved without dragging, over an item or the background.
   * `point` is null when it leaves the canvas.
   */
  onHover?: (itemId: string | null, point: Point | null) => void
  onItemPress?: (id: string, additive: boolean) => void
  /** A press released without dragging. */
  onItemClick?: (id: string, additive: boolean) => void
  /** Points and rects are in world coordinates. */
  onBackgroundClick?: (point: Point, additive: boolean) => void
  /** Dragging the background draws a selection box. */
  onMarqueeStart?: (additive: boolean) => void
  onMarqueeChange?: (rect: Rect) => void
  onDoubleClick?: (itemId: string | null, point: Point) => void
}

/**
 * Optional drag-lifecycle and screen-space pointer callbacks. Kept separate
 * from `CanvasPointerEvents` so existing `Required<CanvasPointerEvents>`
 * callers remain backwards-compatible without changes.
 */
export type CanvasPointerExtensions = {
  /** Fired once when an item drag crosses DRAG_THRESHOLD. */
  onItemDragStart?: (id: string) => void
  /** Fired once when an item is dropped, with its final world and screen coordinates. */
  onItemDragEnd?: (id: string, worldPoint: Point, screenPoint: Point) => void
  /**
   * Fired once instead of `onItemDragEnd` when a drag is interrupted: the
   * browser cancels the pointer, capture is lost, or another gesture starts.
   */
  onItemDragCancel?: (id: string) => void
  /**
   * Fired on hover, move, and leave with world and screen coordinates (both
   * null on leave).
   */
  onScreenPointerMove?: (world: Point | null, screen: Point | null) => void
  /**
   * Optional intercept on background click before `onBackgroundClick`.
   * Return `true` if handled.
   */
  onScreenClick?: (screen: Point, world: Point, additive: boolean) => boolean
  /** Right-click on an item or canvas background. Editable inputs keep native menus. */
  onContextMenu?: (details: {
    itemId: string | null
    worldPoint: Point
    screenPoint: Point
    clientPoint: Point
    target: EventTarget | null
  }) => void
}

type Options = CanvasPointerEvents &
  CanvasPointerExtensions & {
  cameraRef: RefObject<Camera>
  gestureRef: RefObject<Gesture>
  items: readonly CanvasItem[]
  getPosition: GetPosition
  setCamera: (camera: Camera) => void
  requestDraw: () => void
  updateCursor: () => void
}

const getItemId = (target: EventTarget) =>
  (target as Element).closest<HTMLElement>('[data-item-id]')?.dataset.itemId ??
  null

/** Handlers for the canvas element: panning, pinching, dragging and clicks. */
export function useCanvasPointer({
  cameraRef,
  gestureRef,
  items,
  getPosition,
  setCamera,
  requestDraw,
  updateCursor,
  onItemMove,
  onItemDragStart,
  onItemDragEnd,
  onItemDragCancel,
  onHover,
  onScreenPointerMove,
  onItemPress,
  onItemClick,
  onScreenClick,
  onBackgroundClick,
  onMarqueeStart,
  onMarqueeChange,
  onDoubleClick,
  onContextMenu,
}: Options) {
  const isMac =
    typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPad/.test(navigator.userAgent)

  const cancelItemDrag = (drag: Drag | null) => {
    if (drag?.mode === 'item' && drag.moved) onItemDragCancel?.(drag.id)
  }

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    const gesture = gestureRef.current
    const forcePan = event.button === 1 || gesture.isSpaceHeld
    gesture.isSpaceTap = false
    if (event.button !== 0 && event.button !== 1) return
    // On macOS, Ctrl+Click opens the context menu rather than toggling selection.
    if (isMac && event.button === 0 && event.ctrlKey && !event.metaKey) return
    // React also bubbles events here from popups that items render in portals.
    if (!event.currentTarget.contains(event.target as Node)) return
    // Leave controls inside items usable.
    if (!forcePan && isInteractive(event.target)) return
    if (event.button === 1) event.preventDefault() // No autoscroll

    const canvas = event.currentTarget
    const point = toCanvasPoint(canvas, event)
    canvas.setPointerCapture(event.pointerId)
    gesture.pointers.set(event.pointerId, point)

    const id = getItemId(event.target)
    const item = items.find((candidate) => candidate.id === id)
    const isFirst = gesture.pointers.size === 1
    gesture.pressedId = forcePan || !isFirst ? undefined : (item?.id ?? null)

    const world = screenToWorld(cameraRef.current, point)
    if (forcePan || !isFirst) {
      const interruptedDrag = gesture.drag
      gesture.drag = { mode: 'pan', start: point, moved: !isFirst }
      cancelItemDrag(interruptedDrag)
      requestDraw() // Clears the marquee if a second finger ended it.
    } else if (item) {
      const position = getPosition(item)
      gesture.drag = {
        mode: 'item',
        id: item.id,
        grab: { x: world.x - position.x, y: world.y - position.y },
        start: point,
        moved: false,
      }
      onItemPress?.(item.id, isAdditive(event))
    } else {
      gesture.drag = {
        mode: 'marquee',
        origin: world,
        start: point,
        moved: false,
      }
    }
    updateCursor()
  }

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const { pointers, drag } = gestureRef.current
    const previous = pointers.get(event.pointerId)
    const isPointerHover = !drag && event.pointerType !== 'touch'
    const shouldReportScreen =
      Boolean(onScreenPointerMove) &&
      (event.pointerType !== 'touch' || Boolean(drag))
    const needsPoint =
      shouldReportScreen ||
      (isPointerHover && Boolean(onHover)) ||
      Boolean(previous && drag)
    if (!needsPoint) return

    const point = toCanvasPoint(event.currentTarget, event)
    const camera = cameraRef.current
    if (shouldReportScreen || (isPointerHover && onHover)) {
      const world = screenToWorld(camera, point)
      if (shouldReportScreen) onScreenPointerMove?.(world, point)
      if (isPointerHover) onHover?.(getItemId(event.target), world)
    }

    if (!previous || !drag) return

    if (!drag.moved) {
      if (distance(point, drag.start) < DRAG_THRESHOLD) return
      drag.moved = true
      updateCursor()
      if (drag.mode === 'item') onItemDragStart?.(drag.id)
      else if (drag.mode === 'marquee') onMarqueeStart?.(isAdditive(event))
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
    const gesture = gestureRef.current
    const { pointers, drag } = gesture
    if (!pointers.has(event.pointerId) || !drag) return
    if (drag.moved) {
      if (drag.mode === 'item') {
        const screenPoint = toCanvasPoint(event.currentTarget, event)
        const worldPoint = screenToWorld(cameraRef.current, screenPoint)
        gesture.drag = null
        updateCursor()
        onItemDragEnd?.(drag.id, worldPoint, screenPoint)
      }
      return
    }
    if (drag.mode === 'item') {
      onItemClick?.(drag.id, isAdditive(event))
    } else if (drag.mode === 'marquee') {
      const screenPoint = toCanvasPoint(event.currentTarget, event)
      const worldPoint = screenToWorld(cameraRef.current, screenPoint)
      const additive = isAdditive(event)
      if (!onScreenClick?.(screenPoint, worldPoint, additive)) {
        onBackgroundClick?.(drag.origin, additive)
      }
    }
  }

  /**
   * Handles pointercancel and lostpointercapture. The latter also follows
   * pointerup, which has already ended a completed item drag by then.
   */
  const releasePointer = (event: PointerEvent<HTMLCanvasElement>) => {
    const gesture = gestureRef.current
    if (!gesture.pointers.delete(event.pointerId)) return
    const interruptedDrag = gesture.drag
    const [remaining] = gesture.pointers.values()
    gesture.drag = remaining
      ? { mode: 'pan', start: remaining, moved: true }
      : null
    updateCursor()
    requestDraw()
    cancelItemDrag(interruptedDrag)
  }

  const handleDoubleClick = (event: MouseEvent<HTMLCanvasElement>) => {
    if (isInteractive(event.target)) return
    // Pointer capture hides the item from this event, so use the press.
    const { pressedId } = gestureRef.current
    if (pressedId === undefined) return
    const point = toCanvasPoint(event.currentTarget, event)
    onDoubleClick?.(pressedId, screenToWorld(cameraRef.current, point))
  }

  const handleContextMenu = (event: MouseEvent<HTMLCanvasElement>) => {
    if (!onContextMenu) return
    // React bubbles events here from portaled popups/dialogs rendered inside items.
    if (!event.currentTarget.contains(event.target as Node)) return
    // Keep native copy/paste/spellcheck inside editable inputs and textareas.
    if (isEditable(event.target)) return
    event.preventDefault()

    const gesture = gestureRef.current
    if (gesture.drag?.moved) {
      const interruptedDrag = gesture.drag
      gesture.drag = null
      gesture.pointers.clear()
      updateCursor()
      requestDraw()
      cancelItemDrag(interruptedDrag)
      return
    }

    const screenPoint = toCanvasPoint(event.currentTarget, event)
    const worldPoint = screenToWorld(cameraRef.current, screenPoint)
    onContextMenu({
      itemId: getItemId(event.target),
      worldPoint,
      screenPoint,
      clientPoint: { x: event.clientX, y: event.clientY },
      target: event.target,
    })
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerLeave: () => {
      onHover?.(null, null)
      onScreenPointerMove?.(null, null)
    },
    onPointerUp,
    onPointerCancel: releasePointer,
    onLostPointerCapture: releasePointer,
    onDoubleClick: handleDoubleClick,
    onContextMenu: handleContextMenu,
  }
}
