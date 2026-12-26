import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createGesture } from '../gesture'
import { handleCanvasKeyDown } from './use-canvas-keyboard'

class FakeElement {
  isControl: boolean
  constructor(isControl = false) {
    this.isControl = isControl
  }
  closest() {
    return this.isControl ? this : null
  }
}
const body = new FakeElement()

beforeEach(() => {
  vi.stubGlobal('Element', FakeElement)
  vi.stubGlobal('document', { body })
})
afterEach(() => {
  vi.unstubAllGlobals()
})

function press(
  init: Partial<KeyboardEvent>,
  onKeyDown = vi.fn<(event: KeyboardEvent) => void>(),
) {
  const event: { defaultPrevented: boolean } & Partial<KeyboardEvent> = {
    target: body as unknown as EventTarget,
    defaultPrevented: false,
    preventDefault() {
      event.defaultPrevented = true
    },
    ...init,
  }
  const setCamera = vi.fn()
  const gestureRef = { current: createGesture() }
  handleCanvasKeyDown(event as KeyboardEvent, {
    containerRef: { current: { contains: () => true } as unknown as HTMLElement },
    cameraRef: { current: { x: 0, y: 0, zoom: 1 } },
    gestureRef,
    setCamera,
    zoomIn() {},
    zoomOut() {},
    resetZoom() {},
    updateCursor() {},
    onKeyDown,
  })
  return { event, onKeyDown, setCamera, gestureRef }
}

test('Alt chords reach onKeyDown but never pan the canvas', () => {
  const arrow = press({ key: 'ArrowLeft', altKey: true })
  expect(arrow.onKeyDown).toHaveBeenCalledExactlyOnceWith(arrow.event)
  expect(arrow.setCamera).not.toHaveBeenCalled()
  expect(arrow.event.defaultPrevented).toBe(false)

  const space = press({ key: ' ', code: 'Space', altKey: true })
  expect(space.gestureRef.current.isSpaceHeld).toBe(false)
})

test('plain arrows pan unless onKeyDown handles them', () => {
  expect(press({ key: 'ArrowLeft' }).setCamera).toHaveBeenCalledOnce()
  const handled = press(
    { key: 'ArrowLeft' },
    vi.fn((event: KeyboardEvent) => event.preventDefault()),
  )
  expect(handled.setCamera).not.toHaveBeenCalled()
})

test('Alt chords in a text field are left alone', () => {
  const target = new FakeElement(true) as unknown as EventTarget
  const { onKeyDown } = press({ key: 'ArrowLeft', altKey: true, target })
  expect(onKeyDown).not.toHaveBeenCalled()
})
