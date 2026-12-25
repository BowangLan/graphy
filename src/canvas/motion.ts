import type { Point } from '../geometry'
import type { CanvasItem } from './types'

/** How long items, and the camera with them, take to reach a new place. */
export const MOVE_MS = 400
/** For the short steps of a drag that snaps, so the item keeps up. */
export const DRAG_STEP_MS = 120

/** Starts fast and settles, so a change of course midway stays smooth. */
export const easeOut = (progress: number) => 1 - (1 - progress) ** 3

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Tells where to draw an item. Returns the item itself when it's at rest. */
export type GetPosition = (item: CanvasItem) => Point

type Offset = Point & { start: number; duration: number }

/**
 * Eases items to their new positions. Items always hold where they're going,
 * and this keeps how far each is drawn from there, shrinking to nothing.
 * Times are in milliseconds.
 */
export function createItemMotion() {
  let places = new Map<string, Point>()
  const offsets = new Map<string, Offset>()

  const getOffset = (id: string, now: number): Point | null => {
    const offset = offsets.get(id)
    if (!offset) return null
    const progress = Math.max(0, (now - offset.start) / offset.duration)
    if (progress >= 1) return null
    const left = 1 - easeOut(progress)
    return { x: offset.x * left, y: offset.y * left }
  }

  return {
    /**
     * Call when items change. Those that moved ease from where they're drawn
     * now, or go straight there if `duration` is 0. New ones just appear.
     */
    update(items: readonly CanvasItem[], now: number, duration: number) {
      const next = new Map<string, Point>()
      for (const item of items) {
        const { id, x, y } = item
        next.set(id, item)
        const previous = places.get(id)
        if (!previous || (previous.x === x && previous.y === y)) continue
        if (duration <= 0) {
          offsets.delete(id)
          continue
        }
        const current = getOffset(id, now)
        offsets.set(id, {
          x: previous.x + (current?.x ?? 0) - x,
          y: previous.y + (current?.y ?? 0) - y,
          start: now,
          duration,
        })
      }
      for (const id of offsets.keys()) if (!next.has(id)) offsets.delete(id)
      places = next
    },

    getPosition(item: CanvasItem, now: number): Point {
      const offset = getOffset(item.id, now)
      return offset ? { x: item.x + offset.x, y: item.y + offset.y } : item
    },

    /** Whether anything is still moving. Forgets items that have arrived. */
    isMoving(now: number) {
      for (const id of offsets.keys()) {
        if (!getOffset(id, now)) offsets.delete(id)
      }
      return offsets.size > 0
    },
  }
}

export type ItemMotion = ReturnType<typeof createItemMotion>
