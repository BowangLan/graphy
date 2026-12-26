import type { MouseEvent, PointerEvent } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createGesture } from '../gesture'
import { useCanvasPointer as createPointerHandlers } from './use-canvas-pointer'

class FakeElement {
  closest(selector: string) {
    return selector === '[data-item-id]' ? { dataset: { itemId: 'a' } } : null
  }
}

beforeEach(() => {
  vi.stubGlobal('Element', FakeElement)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

function setup() {
  const target = new FakeElement()
  const canvas = {
    contains: () => true,
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  }
  const gestureRef = { current: createGesture() }
  const calls = {
    onItemMove: vi.fn(),
    onItemClick: vi.fn(),
    onItemDragStart: vi.fn(),
    onItemDragEnd: vi.fn(),
    onItemDragCancel: vi.fn(),
    onContextMenu: vi.fn(),
  }
  // It calls no hooks, so it runs without rendering.
  const handlers = createPointerHandlers({
    ...calls,
    cameraRef: { current: { x: 0, y: 0, zoom: 1 } },
    gestureRef,
    items: [{ id: 'a', x: 0, y: 0 }],
    getPosition: ({ x, y }) => ({ x, y }),
    setCamera() {},
    requestDraw() {},
    updateCursor() {},
  })
  const event = (x: number, pointerId = 1) =>
    ({
      pointerId,
      pointerType: 'touch',
      button: 0,
      clientX: x,
      clientY: 0,
      target,
      currentTarget: canvas,
      preventDefault() {},
    }) as unknown as PointerEvent<HTMLCanvasElement>
  const drag = () => {
    handlers.onPointerDown(event(0))
    handlers.onPointerMove(event(50))
    expect(calls.onItemDragStart).toHaveBeenCalledExactlyOnceWith('a')
  }
  return { ...calls, handlers, gestureRef, event, drag }
}

test('releasing the pointer ends the drag once, and never cancels it', () => {
  const { handlers, event, drag, onItemDragEnd, onItemDragCancel } = setup()
  drag()
  handlers.onPointerUp(event(60))
  handlers.onLostPointerCapture(event(60))
  const point = { x: 60, y: 0 }
  expect(onItemDragEnd).toHaveBeenCalledExactlyOnceWith('a', point, point)
  expect(onItemDragCancel).not.toHaveBeenCalled()
})

test('pointercancel cancels the drag once, even as capture is lost too', () => {
  const { handlers, gestureRef, event, drag, onItemDragEnd, onItemDragCancel } =
    setup()
  drag()
  handlers.onPointerCancel(event(60))
  handlers.onLostPointerCapture(event(60))
  handlers.onPointerUp(event(60))
  expect(onItemDragCancel).toHaveBeenCalledExactlyOnceWith('a')
  expect(onItemDragEnd).not.toHaveBeenCalled()
  expect(gestureRef.current.drag).toBeNull()
  expect(gestureRef.current.pointers.size).toBe(0)
})

test('losing capture unexpectedly cancels the drag', () => {
  const { handlers, gestureRef, event, drag, onItemDragEnd, onItemDragCancel } =
    setup()
  drag()
  handlers.onLostPointerCapture(event(60))
  expect(onItemDragCancel).toHaveBeenCalledExactlyOnceWith('a')
  expect(onItemDragEnd).not.toHaveBeenCalled()
  expect(gestureRef.current.drag).toBeNull()
})

test('a second finger or a context menu cancels the drag', () => {
  const pinch = setup()
  pinch.drag()
  pinch.handlers.onPointerDown(pinch.event(90, 2))
  pinch.handlers.onPointerUp(pinch.event(90, 2))
  pinch.handlers.onLostPointerCapture(pinch.event(90, 2))
  expect(pinch.onItemDragCancel).toHaveBeenCalledExactlyOnceWith('a')
  expect(pinch.onItemDragEnd).not.toHaveBeenCalled()

  const menu = setup()
  menu.drag()
  menu.handlers.onContextMenu(
    menu.event(60) as unknown as MouseEvent<HTMLCanvasElement>,
  )
  expect(menu.onItemDragCancel).toHaveBeenCalledExactlyOnceWith('a')
  expect(menu.onItemDragEnd).not.toHaveBeenCalled()
  expect(menu.onContextMenu).not.toHaveBeenCalled()
})

test('a press that never became a drag neither ends nor cancels one', () => {
  const click = setup()
  click.handlers.onPointerDown(click.event(0))
  click.handlers.onPointerUp(click.event(0))
  click.handlers.onLostPointerCapture(click.event(0))
  expect(click.onItemClick).toHaveBeenCalledOnce()

  const cancelled = setup()
  cancelled.handlers.onPointerDown(cancelled.event(0))
  cancelled.handlers.onPointerCancel(cancelled.event(0))
  for (const calls of [click, cancelled]) {
    expect(calls.onItemDragEnd).not.toHaveBeenCalled()
    expect(calls.onItemDragCancel).not.toHaveBeenCalled()
  }
})

test('world-handle drag intercepts before marquee, reports delta, and cancels on pointercancel', () => {
  class BackgroundElement {
    closest() {
      return null
    }
  }
  const target = new BackgroundElement()
  const canvas = {
    contains: () => true,
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  }
  const gestureRef = { current: createGesture() }
  const onWorldDragStart = vi.fn()
  const onWorldDragMove = vi.fn()
  const onWorldDragEnd = vi.fn()
  const onWorldDragCancel = vi.fn()
  const onMarqueeStart = vi.fn()
  const onScreenClick = vi.fn(() => true)

  const handlers = createPointerHandlers({
    onItemMove: vi.fn(),
    onMarqueeStart,
    onScreenClick,
    getWorldDragHandleAt: () => 'group-1',
    onWorldDragStart,
    onWorldDragMove,
    onWorldDragEnd,
    onWorldDragCancel,
    cameraRef: { current: { x: 0, y: 0, zoom: 1 } },
    gestureRef,
    items: [],
    getPosition: ({ x, y }) => ({ x, y }),
    setCamera() {},
    requestDraw() {},
    updateCursor() {},
  })
  const ev = (x: number, y = 0) =>
    ({
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      clientX: x,
      clientY: y,
      target,
      currentTarget: canvas,
      preventDefault() {},
    }) as unknown as PointerEvent<HTMLCanvasElement>

  // Dragging moves handle and never starts marquee.
  handlers.onPointerDown(ev(10, 20))
  handlers.onPointerMove(ev(60, 45))
  expect(onMarqueeStart).not.toHaveBeenCalled()
  expect(onWorldDragStart).toHaveBeenCalledWith('group-1', { x: 10, y: 20 })
  expect(onWorldDragMove).toHaveBeenCalledWith(
    'group-1',
    { x: 50, y: 25 },
    { x: 60, y: 45 },
  )
  handlers.onPointerUp(ev(70, 50))
  expect(onWorldDragEnd).toHaveBeenCalledWith(
    'group-1',
    { x: 60, y: 30 },
    { x: 70, y: 50 },
  )

  // Clicking without dragging falls through to onScreenClick.
  handlers.onPointerDown(ev(10, 20))
  handlers.onPointerUp(ev(10, 20))
  expect(onScreenClick).toHaveBeenCalledOnce()

  // pointercancel invokes onWorldDragCancel and never onWorldDragEnd.
  onWorldDragEnd.mockClear()
  handlers.onPointerDown(ev(0, 0))
  handlers.onPointerMove(ev(40, 0))
  handlers.onPointerCancel(ev(40, 0))
  expect(onWorldDragCancel).toHaveBeenCalledExactlyOnceWith('group-1')
  expect(onWorldDragEnd).not.toHaveBeenCalled()
})
