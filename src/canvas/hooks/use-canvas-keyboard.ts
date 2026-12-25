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
  onKeyDown?: (event: KeyboardEvent) => void
  onSpaceTap?: () => void
}

/** Zoom shortcuts, arrow keys, and holding Space to pan. */
export function useCanvasKeyboard({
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
}: Options) {
  const handleKeyDown = useEventCallback((event: KeyboardEvent) => {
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

    if (event.altKey || isInteractive(event.target)) return
    onKeyDown?.(event)
    if (event.defaultPrevented) return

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
  })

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
