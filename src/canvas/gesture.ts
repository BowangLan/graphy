import type { Point, Rect } from '../geometry'
import { screenToWorld, type Camera } from './camera'

export type Drag = {
  start: Point
  /** False until the pointer passes DRAG_THRESHOLD, so clicks don't nudge. */
  moved: boolean
} & (
  | { mode: 'pan' }
  /** `grab` is the pointer's world offset from the item's origin. */
  | { mode: 'item'; id: string; grab: Point }
  /** World-space container drag handle (e.g. a Group header). */
  | { mode: 'handle'; id: string; origin: Point }
  /** `origin` is in world coordinates, so it holds still while scrolling. */
  | { mode: 'marquee'; origin: Point }
)

/** The input in progress. Lives in a ref and changes without re-rendering. */
export type Gesture = {
  pointers: Map<number, Point>
  drag: Drag | null
  /** Item under the last press; null is the background, undefined a pan. */
  pressedId: string | null | undefined
  isSpaceHeld: boolean
  /** Whether releasing Space now counts as a tap. */
  isSpaceTap: boolean
}

export const createGesture = (): Gesture => ({
  pointers: new Map(),
  drag: null,
  pressedId: undefined,
  isSpaceHeld: false,
  isSpaceTap: false,
})

/** The selection box in world coordinates, or null when there isn't one. */
export function getMarquee(
  { drag, pointers }: Gesture,
  camera: Camera,
): Rect | null {
  const [pointer] = pointers.values()
  return drag?.mode === 'marquee' && drag.moved && pointer
    ? rectBetween(drag.origin, screenToWorld(camera, pointer))
    : null
}

export function rectBetween(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  }
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
