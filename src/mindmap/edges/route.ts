import type { Point } from '../../geometry'
import type { Anchor } from '../../graph/geometry'

/** How far an edge runs straight out of a port before it doubles back. */
const STUB = 24
/** Space between a node and an edge going around it. */
const CLEARANCE = 10
/** Edges run midway between nodes this close, and hug the first otherwise. */
const MAX_SHARED_GAP = 160

const isAheadHorizontal = (from: Anchor, to: Anchor) =>
  from.direction.x !== 0 &&
  to.direction.x === -from.direction.x &&
  (to.point.x - from.point.x) * from.direction.x >= 0

const isAheadVertical = (from: Anchor, to: Anchor) =>
  from.direction.y !== 0 &&
  to.direction.y === -from.direction.y &&
  (to.point.y - from.point.y) * from.direction.y >= 0

/** Whether the ports face each other, so an edge can go straight across. */
export const isAhead = (from: Anchor, to: Anchor) =>
  isAheadHorizontal(from, to) || isAheadVertical(from, to)

/** The corners of an edge made of straight runs. Always an even number. */
export function getRoute(
  from: Anchor,
  to: Anchor,
  laneOffset = 0,
): Point[] {
  if (isAheadHorizontal(from, to)) {
    const minX = Math.min(from.point.x, to.point.x)
    const maxX = Math.max(from.point.x, to.point.x)
    const rawX = (from.point.x + to.point.x) / 2 + laneOffset
    const x = Math.max(minX, Math.min(maxX, rawX))
    return [
      { x, y: from.point.y },
      { x, y: to.point.y },
    ]
  }
  if (isAheadVertical(from, to)) {
    const minY = Math.min(from.point.y, to.point.y)
    const maxY = Math.max(from.point.y, to.point.y)
    const rawY = (from.point.y + to.point.y) / 2 + laneOffset
    const y = Math.max(minY, Math.min(maxY, rawY))
    return [
      { x: from.point.x, y },
      { x: to.point.x, y },
    ]
  }
  // Leave both ports outward, and cross over between the nodes.
  const start = stub(from)
  const end = stub(to)
  const y = getCrossing(from, to) + laneOffset
  return [start, { x: start.x, y }, { x: end.x, y }, end]
}

/** The height at which to cross without running behind either node. */
export function getCrossing(from: Anchor, to: Anchor) {
  const a = getSpan(from)
  const b = getSpan(to)
  const offset = (gap: number) =>
    gap <= MAX_SHARED_GAP ? gap / 2 : CLEARANCE
  if (b.top > a.bottom) return a.bottom + offset(b.top - a.bottom)
  if (a.top > b.bottom) return a.top - offset(a.top - b.bottom)
  return Math.max(a.bottom, b.bottom) + CLEARANCE
}

const getSpan = ({ point, rect }: Anchor) =>
  rect
    ? { top: rect.y, bottom: rect.y + rect.height }
    : { top: point.y, bottom: point.y }

const stub = ({ point, direction }: Anchor): Point => ({
  x: point.x + direction.x * STUB,
  y: point.y + direction.y * STUB,
})
