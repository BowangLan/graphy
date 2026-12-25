import type { Point, Rect } from '../geometry'

export type CanvasItem = {
  id: string
  /** World coordinates of the top-left corner. */
  x: number
  y: number
}

export type CanvasHandle = {
  toWorld: (event: { clientX: number; clientY: number }) => Point
  getZoom: () => number
  /**
   * Layout size in world units, including the gutter, or null before the item
   * is mounted.
   */
  getItemSize: (id: string) => { width: number; height: number } | null
  /** Pans just enough to bring a world rect into view. */
  reveal: (rect: Rect) => void
  /**
   * Shows a whole world rect, zooming out if it's large. Glides there, or jumps
   * if `instant`.
   */
  fit: (rect: Rect, options?: { instant?: boolean }) => void
  requestDraw: () => void
}

/** What scrolling does without a modifier key. */
export type ScrollMode = 'pan' | 'zoom'

/** Adds an item's element, and returns a function that removes it. */
export type RegisterElement = (id: string, element: HTMLElement) => () => void
