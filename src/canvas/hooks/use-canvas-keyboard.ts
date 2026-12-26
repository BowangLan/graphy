import { useEffect, type RefObject } from 'react'
import { useEventCallback } from '../../hooks/use-event-callback'
import { panBy, type Camera } from '../camera'
import { isInteractive } from '../dom'
import type { Gesture } from '../gesture'

const ARROW_PAN = 64

type Options = {
  containerRef: RefObject<HTMLElement | null>
  cameraRef: RefObject<Camera>
  gestureRef: RefObject<Gesture>
  setCamera: (camera: Camera) => void
  zoomIn: () => void
  zoomOut: () => void
  resetZoom: () => void
  updateCursor: () => void
  requestDraw?: () => void
  onCancelDrag?: () => boolean
  onKeyDown?: (event: KeyboardEvent) => void
  onSpaceTap?: () => void
}

/** Offers a key to `onKeyDown` first, then pans or zooms if it's unhandled. */
export function handleCanvasKeyDown(
  event: KeyboardEvent,
  {
    containerRef,
    cameraRef,
    gestureRef,
    setCamera,
    zoomIn,
    zoomOut,
    resetZoom,
    updateCursor,
    onCancelDrag,
    onKeyDown,
  }: Options,
) {
  // Leave keys pressed in dialogs, menus and other overlays alone.
  const target = event.target as Node
  if (
    event.defaultPrevented ||
    (target !== document.body && !containerRef.current?.contains(target))
  ) {
    return
  }

  if (event.key === 'Escape' && onCancelDrag?.()) {
    event.preventDefault()
    return
  }

  if (event.ctrlKey || event.metaKey) {
    if (event.key === '=' || event.key === '+') {
      zoomIn()
    } else if (event.key === '-') {
      zoomOut()
    } else if (event.key === '0') {
      resetZoom()
    } else {
      if (!isInteractive(event.target)) onKeyDown?.(event)
      return
    }
    event.preventDefault()
    return
  }

  if (isInteractive(event.target)) return
  onKeyDown?.(event)
  // Alt chords can be handled above, but never pan the canvas.
  if (event.defaultPrevented || event.altKey) return

  const camera = cameraRef.current
  if (event.code === 'Space') {
    if (!event.repeat) gestureRef.current.isSpaceTap = true
    gestureRef.current.isSpaceHeld = true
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

/** Zoom shortcuts, arrow keys, and holding Space to pan. */
export function useCanvasKeyboard(options: Options) {
  const { gestureRef, updateCursor, onSpaceTap } = options
  const handleKeyDown = useEventCallback((event: KeyboardEvent) =>
    handleCanvasKeyDown(event, options),
  )

  const releaseSpace = useEventCallback(() => {
    gestureRef.current.isSpaceHeld = false
    updateCursor()
  })

  const handleKeyUp = useEventCallback((event: KeyboardEvent) => {
    if (event.code !== 'Space') return
    const { isSpaceHeld, isSpaceTap } = gestureRef.current
    releaseSpace()
    if (isSpaceHeld && isSpaceTap) onSpaceTap?.()
  })

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', releaseSpace)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', releaseSpace)
    }
  }, [handleKeyDown, handleKeyUp, releaseSpace])
}
