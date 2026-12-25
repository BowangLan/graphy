import type { Point } from '../../geometry'
import type { Anchor } from '../../graph/geometry'
import type { EdgeType } from '../../graph/model'
import { getCrossing, getRoute, isAhead } from './route'

export type EdgeSpec = {
  /** World-space path, used for both drawing and hit testing. */
  getPath: (from: Anchor, to: Anchor, laneOffset?: number) => Path2D
  /** Point near the middle of the edge, for drawing a relationship label. */
  getMidpoint: (from: Anchor, to: Anchor, laneOffset?: number) => Point
}

const CORNER_RADIUS = 12
const MAX_ARC_BEND = 140
const ARC_BEND_RATIO = 0.22

function curveControlPoints(from: Anchor, to: Anchor, laneOffset = 0) {
  const reach = Math.min(120, distance(from.point, to.point) / 2)
  return controlPointsAlong(from, to, reach, laneOffset)
}

function organicControlPoints(from: Anchor, to: Anchor, laneOffset = 0) {
  const dx = Math.abs(to.point.x - from.point.x)
  const dist = distance(from.point, to.point)
  const reach = Math.max(dx * 0.65, Math.min(dist * 0.35, 80))
  return controlPointsAlong(from, to, reach, laneOffset)
}

function controlPointsAlong(
  from: Anchor,
  to: Anchor,
  reach: number,
  laneOffset = 0,
) {
  const shiftX = from.direction.x !== 0 ? laneOffset : 0
  const shiftY = from.direction.y !== 0 ? laneOffset : 0
  return {
    c1: {
      x: from.point.x + from.direction.x * reach + shiftX,
      y: from.point.y + from.direction.y * reach + shiftY,
    },
    c2: {
      x: to.point.x + to.direction.x * reach + shiftX,
      y: to.point.y + to.direction.y * reach + shiftY,
    },
  }
}

function cubicPath(from: Point, c1: Point, c2: Point, to: Point) {
  const path = new Path2D()
  path.moveTo(from.x, from.y)
  path.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, to.x, to.y)
  return path
}

function cubicMidpoint(from: Point, c1: Point, c2: Point, to: Point): Point {
  return {
    x: (from.x + 3 * c1.x + 3 * c2.x + to.x) / 8,
    y: (from.y + 3 * c1.y + 3 * c2.y + to.y) / 8,
  }
}

/** Whether ports oppose each other horizontally, so a smooth horizontal U-loop applies. */
const isOpposingHorizontal = (from: Anchor, to: Anchor) =>
  from.direction.x !== 0 && to.direction.x === -from.direction.x

function organicLoop(from: Anchor, to: Anchor, laneOffset = 0) {
  const mid: Point = {
    x: (from.point.x + to.point.x) / 2,
    y: getCrossing(from, to) + laneOffset,
  }
  const spanX = Math.abs(to.point.x - from.point.x)
  const spanY = Math.abs(to.point.y - from.point.y)
  const loop = Math.max(48, Math.min(Math.max(spanX * 0.35, spanY * 0.35), 140))
  const c1: Point = {
    x: from.point.x + from.direction.x * loop,
    y: from.point.y,
  }
  const c2: Point = {
    x: from.point.x + from.direction.x * loop,
    y: mid.y,
  }
  const c3: Point = {
    x: to.point.x + to.direction.x * loop,
    y: mid.y,
  }
  const c4: Point = {
    x: to.point.x + to.direction.x * loop,
    y: to.point.y,
  }
  return { mid, c1, c2, c3, c4 }
}

function arcControlPoint(from: Point, to: Point, laneOffset = 0): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dist = Math.hypot(dx, dy)
  if (dist === 0) return { x: from.x, y: from.y }
  const bend = Math.min(dist * ARC_BEND_RATIO, MAX_ARC_BEND) + laneOffset
  return {
    x: (from.x + to.x) / 2 + (dy / dist) * bend,
    y: (from.y + to.y) / 2 - (dx / dist) * bend,
  }
}

export const edgeTypes: Record<EdgeType, EdgeSpec> = {
  curve: {
    getPath(from, to, laneOffset = 0) {
      // A curve back to a node behind would be hidden by the nodes.
      if (!isAhead(from, to)) {
        return roundedLine([
          from.point,
          ...getRoute(from, to, laneOffset),
          to.point,
        ])
      }
      const { c1, c2 } = curveControlPoints(from, to, laneOffset)
      return cubicPath(from.point, c1, c2, to.point)
    },
    getMidpoint(from, to, laneOffset = 0) {
      if (!isAhead(from, to)) return getRouteMidpoint(from, to, laneOffset)
      const { c1, c2 } = curveControlPoints(from, to, laneOffset)
      return cubicMidpoint(from.point, c1, c2, to.point)
    },
  },
  organic: {
    getPath(from, to, laneOffset = 0) {
      if (!isAhead(from, to) && isOpposingHorizontal(from, to)) {
        const { mid, c1, c2, c3, c4 } = organicLoop(from, to, laneOffset)
        const path = new Path2D()
        path.moveTo(from.point.x, from.point.y)
        path.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, mid.x, mid.y)
        path.bezierCurveTo(c3.x, c3.y, c4.x, c4.y, to.point.x, to.point.y)
        return path
      }
      const { c1, c2 } = organicControlPoints(from, to, laneOffset)
      return cubicPath(from.point, c1, c2, to.point)
    },
    getMidpoint(from, to, laneOffset = 0) {
      if (!isAhead(from, to) && isOpposingHorizontal(from, to)) {
        return organicLoop(from, to, laneOffset).mid
      }
      const { c1, c2 } = organicControlPoints(from, to, laneOffset)
      return cubicMidpoint(from.point, c1, c2, to.point)
    },
  },
  arc: {
    getPath(from, to, laneOffset = 0) {
      const cp = arcControlPoint(from.point, to.point, laneOffset)
      const path = new Path2D()
      path.moveTo(from.point.x, from.point.y)
      path.quadraticCurveTo(cp.x, cp.y, to.point.x, to.point.y)
      return path
    },
    getMidpoint(from, to, laneOffset = 0) {
      const cp = arcControlPoint(from.point, to.point, laneOffset)
      return {
        x: (from.point.x + 2 * cp.x + to.point.x) / 4,
        y: (from.point.y + 2 * cp.y + to.point.y) / 4,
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
  'smooth-step': {
    getPath: (from, to, laneOffset = 0) =>
      roundedLine([from.point, ...getRoute(from, to, laneOffset), to.point]),
    getMidpoint: getRouteMidpoint,
  },
  elbow: {
    getPath: (from, to, laneOffset = 0) =>
      polyline([from.point, ...getRoute(from, to, laneOffset), to.point]),
    getMidpoint: getRouteMidpoint,
  },
}

function getRouteMidpoint(
  from: Anchor,
  to: Anchor,
  laneOffset = 0,
): Point {
  const corners = getRoute(from, to, laneOffset)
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
