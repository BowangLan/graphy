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

export function worldToScreen(camera: Camera, point: Point): Point {
  return {
    x: point.x * camera.zoom + camera.x,
    y: point.y * camera.zoom + camera.y,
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

export type FitInsets = {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

export type FitReadableOptions = {
  insets?: FitInsets
  minZoom?: number
  maxZoom?: number
  instant?: boolean
}

/**
 * Frames a world rect inside the safe viewport area (`insets`) while clamping
 * zoom to a readable range (`[minZoom, maxZoom]`, defaulting to `[0.6, 1]`).
 * Tall groups are top-aligned so their header and opening items land in view.
 */
export function fitReadable(
  rect: Rect,
  viewport: Size,
  options: Omit<FitReadableOptions, 'instant'> = {},
): Camera {
  const minZoom = options.minZoom ?? 0.6
  const maxZoom = options.maxZoom ?? 1
  const top = options.insets?.top ?? FIT_MARGIN
  const right = options.insets?.right ?? FIT_MARGIN
  const bottom = options.insets?.bottom ?? FIT_MARGIN
  const left = options.insets?.left ?? FIT_MARGIN

  const availW = Math.max(1, viewport.width - left - right)
  const availH = Math.max(1, viewport.height - top - bottom)
  const rectW = Math.max(1, rect.width)
  const rectH = Math.max(1, rect.height)

  const fitZoom = Math.min(availW / rectW, availH / rectH)
  const clamped = Math.max(minZoom, Math.min(maxZoom, fitZoom))
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, clamped))

  const scaledW = rectW * zoom
  const scaledH = rectH * zoom

  const x =
    scaledW <= availW
      ? left + (availW - scaledW) / 2 - rect.x * zoom
      : left - rect.x * zoom
  const y =
    scaledH <= availH
      ? top + (availH - scaledH) / 2 - rect.y * zoom
      : top - rect.y * zoom

  return { x, y, zoom }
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
