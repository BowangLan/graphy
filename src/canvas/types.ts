import type { Point, Rect, Size } from '../geometry'
import type { Camera, FitReadableOptions } from './camera'

export type CanvasItem = {
  id: string
  /** World coordinates of the top-left corner. */
  x: number
  y: number
}

export type CanvasHandle = {
  toWorld: (event: { clientX: number; clientY: number }) => Point
  toScreen: (point: Point) => Point
  getViewportSize: () => Size
  getZoom: () => number
  getCamera: () => Camera
  /** Jumps the camera immediately, stopping any active camera spring. */
  setCamera: (camera: Camera) => void
  /** Glides the camera to a saved position and zoom. */
  glideTo: (camera: Camera) => void
  /**
   * Layout size in world units, including the gutter, or null before the item
   * is mounted.
   */
  getItemSize: (id: string) => { width: number; height: number } | null
  /** Live viewport-space rect of an item's inner frame (excluding gutter). */
  getItemScreenRect: (id: string) => Rect | null
  /** Whether a pointer drag, marquee, pan, or Space-pan gesture is currently active. */
  isGestureActive: () => boolean
  /** Resets zoom to 100% around the viewport center. */
  resetZoom: () => void
  /** Pans just enough to bring a world rect into view. */
  reveal: (rect: Rect) => void
  /**
   * Shows a whole world rect, zooming out if it's large. Glides there, or jumps
   * if `instant`.
   */
  fit: (rect: Rect, options?: { instant?: boolean }) => void
  /**
   * Frames a world rect at a readable zoom (`[0.6, 1]` by default), top-aligning
   * tall groups and respecting UI overlay insets.
   */
  fitReadable: (rect: Rect, options?: FitReadableOptions) => void
  requestDraw: () => void
}

/** What scrolling does without a modifier key. */
export type ScrollMode = 'pan' | 'zoom'

/** Adds an item's element, and returns a function that removes it. */
export type RegisterElement = (id: string, element: HTMLElement) => () => void
