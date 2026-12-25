import type { MouseEvent, PointerEvent, RefObject } from 'react'
import type { Point, Rect } from '../../geometry'
import { panBy, screenToWorld, zoomTo, type Camera } from '../camera'
import { isAdditive, isInteractive, toCanvasPoint } from '../dom'
import { distance, midpoint, rectBetween, type Gesture } from '../gesture'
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

type Options = CanvasPointerEvents & {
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
  onHover,
  onItemPress,
  onItemClick,
  onBackgroundClick,
  onMarqueeStart,
  onMarqueeChange,
  onDoubleClick,
}: Options) {
  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    const gesture = gestureRef.current
    const forcePan = event.button === 1 || gesture.isSpaceHeld
    gesture.isSpaceTap = false
    if (event.button !== 0 && event.button !== 1) return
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
      gesture.drag = { mode: 'pan', start: point, moved: !isFirst }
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
    if (!drag && event.pointerType !== 'touch') {
      const point = toCanvasPoint(event.currentTarget, event)
      onHover?.(
        getItemId(event.target),
        screenToWorld(cameraRef.current, point),
      )
    }
    const previous = pointers.get(event.pointerId)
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
    const { pointers, drag } = gestureRef.current
    if (!pointers.has(event.pointerId) || !drag || drag.moved) return
    if (drag.mode === 'item') {
      onItemClick?.(drag.id, isAdditive(event))
    } else if (drag.mode === 'marquee') {
      onBackgroundClick?.(drag.origin, isAdditive(event))
    }
  }

  // Also fires after pointerup and pointercancel.
  const onLostPointerCapture = (event: PointerEvent<HTMLCanvasElement>) => {
    const gesture = gestureRef.current
    gesture.pointers.delete(event.pointerId)
    const [remaining] = gesture.pointers.values()
    gesture.drag = remaining
      ? { mode: 'pan', start: remaining, moved: true }
      : null
    updateCursor()
    requestDraw()
  }

  const handleDoubleClick = (event: MouseEvent<HTMLCanvasElement>) => {
    if (isInteractive(event.target)) return
    // Pointer capture hides the item from this event, so use the press.
    const { pressedId } = gestureRef.current
    if (pressedId === undefined) return
    const point = toCanvasPoint(event.currentTarget, event)
    onDoubleClick?.(pressedId, screenToWorld(cameraRef.current, point))
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerLeave: () => onHover?.(null, null),
    onPointerUp,
    onLostPointerCapture,
    onDoubleClick: handleDoubleClick,
  }
}
