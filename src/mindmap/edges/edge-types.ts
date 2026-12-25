import type { Point } from '../../geometry'
import type { Anchor } from '../../graph/geometry'
import type { EdgeType } from '../../graph/model'
import { getRoute, isAhead } from './route'

export type EdgeSpec = {
  /** World-space path, used for both drawing and hit testing. */
  getPath: (from: Anchor, to: Anchor) => Path2D
  /** Point near the middle of the edge, for drawing a relationship label. */
  getMidpoint: (from: Anchor, to: Anchor) => Point
}

const CORNER_RADIUS = 12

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
      // A curve back to a node behind would be hidden by the nodes.
      if (!isAhead(from, to)) {
        return roundedLine([from.point, ...getRoute(from, to), to.point])
      }
      const { c1, c2 } = curveControlPoints(from, to)
      const path = new Path2D()
      path.moveTo(from.point.x, from.point.y)
      path.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, to.point.x, to.point.y)
      return path
    },
    getMidpoint(from, to) {
      if (!isAhead(from, to)) return getRouteMidpoint(from, to)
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
      polyline([from.point, ...getRoute(from, to), to.point]),
    getMidpoint: getRouteMidpoint,
  },
}

function getRouteMidpoint(from: Anchor, to: Anchor): Point {
  const corners = getRoute(from, to)
  const middle = corners.length / 2
  const a = corners[middle - 1]
  const b = corners[middle]
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function roundedLine(points: Point[]) {
  const path = new Path2D()
  path.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = points.slice(i - 1, i + 2)
    const radius = Math.min(
      CORNER_RADIUS,
      distance(before, corner) / 2,
      distance(corner, after) / 2,
    )
    path.arcTo(corner.x, corner.y, after.x, after.y, radius)
  }
  const end = points[points.length - 1]
  path.lineTo(end.x, end.y)
  return path
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

function polyline([start, ...rest]: Point[]) {
  const path = new Path2D()
  path.moveTo(start.x, start.y)
  for (const { x, y } of rest) path.lineTo(x, y)
  return path
}
