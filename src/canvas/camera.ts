import type { Point, Rect, Size } from '../geometry'

/** Maps world to screen (CSS px): screen = world * zoom + (x, y). */
export type Camera = { x: number; y: number; zoom: number }

export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 8
const REVEAL_MARGIN = 48
/** Clears the toolbars. */
const FIT_MARGIN = 72

export function screenToWorld(camera: Camera, point: Point): Point {
  return {
    x: (point.x - camera.x) / camera.zoom,
    y: (point.y - camera.y) / camera.zoom,
  }
}

export function panBy(camera: Camera, dx: number, dy: number): Camera {
  return { ...camera, x: camera.x + dx, y: camera.y + dy }
}

/** Zooms while keeping the world point under `anchor` fixed on screen. */
export function zoomTo(camera: Camera, zoom: number, anchor: Point): Camera {
  const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
  const world = screenToWorld(camera, anchor)
  return {
    x: anchor.x - world.x * next,
    y: anchor.y - world.y * next,
    zoom: next,
  }
}

/** Pans just enough to bring a world rect into view. */
export function panToReveal(camera: Camera, rect: Rect, viewport: Size): Camera {
  const dx = revealOffset(
    rect.x * camera.zoom + camera.x,
    rect.width * camera.zoom,
    viewport.width,
  )
  const dy = revealOffset(
    rect.y * camera.zoom + camera.y,
    rect.height * camera.zoom,
    viewport.height,
  )
  return dx || dy ? panBy(camera, dx, dy) : camera
}

/** Centers a world rect, zooming out from 100% as far as needed to fit it. */
export function fitTo(rect: Rect, viewport: Size): Camera {
  const zoom = Math.max(
    MIN_ZOOM,
    Math.min(
      1,
      (viewport.width - FIT_MARGIN * 2) / rect.width,
      (viewport.height - FIT_MARGIN * 2) / rect.height,
    ),
  )
  return {
    x: viewport.width / 2 - (rect.x + rect.width / 2) * zoom,
    y: viewport.height / 2 - (rect.y + rect.height / 2) * zoom,
    zoom,
  }
}

/** Every world point moves in a straight line on screen between the two. */
export function mixCameras(from: Camera, to: Camera, amount: number): Camera {
  const mix = (a: number, b: number) => a + (b - a) * amount
  return {
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    zoom: mix(from.zoom, to.zoom),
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
