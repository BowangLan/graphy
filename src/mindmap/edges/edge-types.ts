import type { Point } from '../../geometry'
import type { Anchor } from '../../graph/geometry'
import type { EdgeType } from '../../graph/model'

export type EdgeSpec = {
  /** World-space path, used for both drawing and hit testing. */
  getPath: (from: Anchor, to: Anchor) => Path2D
  /** Point near the middle of the edge, for drawing a relationship label. */
  getMidpoint: (from: Anchor, to: Anchor) => Point
}

/** How far an elbow runs straight out of a port before it doubles back. */
const ELBOW_STUB = 24

function curveControlPoints(from: Anchor, to: Anchor) {
  const distance = Math.hypot(
    to.point.x - from.point.x,
    to.point.y - from.point.y,
  )
  const reach = Math.min(120, distance / 2)
  return {
    c1: {
      x: from.point.x + from.direction.x * reach,
      y: from.point.y + from.direction.y * reach,
    },
    c2: {
      x: to.point.x + to.direction.x * reach,
      y: to.point.y + to.direction.y * reach,
    },
  }
}

export const edgeTypes: Record<EdgeType, EdgeSpec> = {
  curve: {
    getPath(from, to) {
      const { c1, c2 } = curveControlPoints(from, to)
      const path = new Path2D()
      path.moveTo(from.point.x, from.point.y)
      path.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, to.point.x, to.point.y)
      return path
    },
    getMidpoint(from, to) {
      const { c1, c2 } = curveControlPoints(from, to)
      return {
        x: (from.point.x + 3 * c1.x + 3 * c2.x + to.point.x) / 8,
        y: (from.point.y + 3 * c1.y + 3 * c2.y + to.point.y) / 8,
      }
    },
  },
  straight: {
    getPath: (from, to) => polyline([from.point, to.point]),
    getMidpoint: (from, to) => ({
      x: (from.point.x + to.point.x) / 2,
      y: (from.point.y + to.point.y) / 2,
    }),
  },
  elbow: {
    getPath: (from, to) =>
      polyline([from.point, ...getElbowCorners(from, to), to.point]),
    getMidpoint: (from, to) => {
      const corners = getElbowCorners(from, to)
      const midIndex = Math.floor(corners.length / 2)
      const a = corners[midIndex - 1] ?? from.point
      const b = corners[midIndex] ?? to.point
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    },
  },
}

function getElbowCorners(from: Anchor, to: Anchor): Point[] {
  // Ports on facing sides, with the child ahead: one step in the middle.
  const isAhead =
    from.direction.x !== 0 &&
    to.direction.x === -from.direction.x &&
    (to.point.x - from.point.x) * from.direction.x >= 0
  if (isAhead) {
    const x = (from.point.x + to.point.x) / 2
    return [
      { x, y: from.point.y },
      { x, y: to.point.y },
    ]
  }
  // Otherwise leave both ports outward, and cross over halfway between.
  const start = stub(from)
  const end = stub(to)
  const y = (start.y + end.y) / 2
  return [start, { x: start.x, y }, { x: end.x, y }, end]
}

const stub = ({ point, direction }: Anchor): Point => ({
  x: point.x + direction.x * ELBOW_STUB,
  y: point.y + direction.y * ELBOW_STUB,
})

function polyline([start, ...rest]: Point[]) {
  const path = new Path2D()
  path.moveTo(start.x, start.y)
  for (const { x, y } of rest) path.lineTo(x, y)
  return path
}
