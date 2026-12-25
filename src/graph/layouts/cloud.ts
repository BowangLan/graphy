import type { Point, Rect, Size } from '../../geometry'
import { centerOn } from '../geometry'
import type { Layout } from './types'

const GAP: Size = { width: 40, height: 28 }
/** Distance between the spots tried, along the spiral and between its turns. */
const STEP = 10

/**
 * Packs nodes into a round cloud. Each takes the first free spot on a spiral
 * out from the middle, so types form rings, starting with the first.
 */
export const cloudLayout: Layout = (groups) => {
  const placed: Rect[] = []
  // Spots already passed stay taken, so each node carries on from the last.
  let angle = 0

  const placeNext = (size: Size): Point => {
    for (;;) {
      const radius = (angle / (Math.PI * 2)) * STEP
      const corner = centerOn(size, {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
      })
      const rect = { ...corner, width: size.width, height: size.height }
      if (!placed.some((other) => isTooClose(rect, other))) {
        placed.push(rect)
        return corner
      }
      angle += STEP / Math.max(radius, STEP)
    }
  }

  return groups.map((group) => group.map(placeNext))
}

const isTooClose = (a: Rect, b: Rect) =>
  a.x < b.x + b.width + GAP.width &&
  b.x < a.x + a.width + GAP.width &&
  a.y < b.y + b.height + GAP.height &&
  b.y < a.y + a.height + GAP.height
