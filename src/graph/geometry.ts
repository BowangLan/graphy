import type { Point, Rect, Size } from '../geometry'
import type { Port } from './model'

/** A port's resolved world position. */
export type Anchor = {
  point: Point
  direction: Point
  /** The node it's on, for edges to go around. */
  rect?: Rect
}

const LEVEL_GAP = 80
const NODE_GAP = 16

export const center = (rect: Rect): Point => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
})

/** Top-left corner that centers a size on `point`. */
export const centerOn = (size: Size, point: Point): Point => ({
  x: point.x - size.width / 2,
  y: point.y - size.height / 2,
})

/** The smallest rect around all of `rects`, which can't be empty. */
export function boundsOf(rects: readonly Rect[]): Rect {
  const x = Math.min(...rects.map((rect) => rect.x))
  const y = Math.min(...rects.map((rect) => rect.y))
  return {
    x,
    y,
    width: Math.max(...rects.map((rect) => rect.x + rect.width)) - x,
    height: Math.max(...rects.map((rect) => rect.y + rect.height)) - y,
  }
}

export function contains(rect: Rect, point: Point) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  )
}

export function intersects(a: Rect, b: Rect) {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  )
}

export function getAnchor(rect: Rect, port: Port): Anchor {
  return {
    point: {
      x: rect.x + rect.width * port.position.x,
      y: rect.y + rect.height * port.position.y,
    },
    direction: port.direction,
    rect,
  }
}

/** The port that faces most directly against `direction`. */
export function facingPort(ports: readonly Port[], direction: Point): Port {
  const dot = (port: Port) =>
    port.direction.x * direction.x + port.direction.y * direction.y
  return ports.reduce((best, port) => (dot(port) < dot(best) ? port : best))
}

export function nearestPort(
  rect: Rect,
  ports: readonly Port[],
  point: Point,
): Port {
  const distance = (port: Port) => {
    const anchor = getAnchor(rect, port).point
    return Math.hypot(anchor.x - point.x, anchor.y - point.y)
  }
  return ports.reduce((best, port) =>
    distance(port) < distance(best) ? port : best,
  )
}

/** Top-left corner that puts a port at `point`. */
export function placeByPort(
  size: Size,
  port: Port,
  point: Point,
): Point {
  return {
    x: point.x - size.width * port.position.x,
    y: point.y - size.height * port.position.y,
  }
}

/** Where a new child's port goes, one level out from the parent's port. */
export function levelOut({ point, direction }: Anchor): Point {
  return {
    x: point.x + direction.x * LEVEL_GAP,
    y: point.y + direction.y * LEVEL_GAP,
  }
}

/** Slides a rect across the growth direction until it overlaps nothing. */
export function findFreePosition(
  rect: Rect,
  obstacles: readonly Rect[],
  growth: Point,
): Point {
  const slideDown = Math.abs(growth.x) >= Math.abs(growth.y)
  let { x, y } = rect
  for (;;) {
    const hit = obstacles.find(
      (other) =>
        x < other.x + other.width + NODE_GAP &&
        x + rect.width + NODE_GAP > other.x &&
        y < other.y + other.height + NODE_GAP &&
        y + rect.height + NODE_GAP > other.y,
    )
    if (!hit) return { x, y }
    if (slideDown) y = hit.y + hit.height + NODE_GAP
    else x = hit.x + hit.width + NODE_GAP
  }
}

/** The closest rect in a direction, favouring ones straight ahead. */
export function findInDirection<T extends { rect: Rect }>(
  from: Rect,
  candidates: readonly T[],
  direction: Point,
): T | null {
  const origin = center(from)
  let best: T | null = null
  let bestScore = Infinity
  for (const candidate of candidates) {
    const { x, y } = center(candidate.rect)
    const dx = x - origin.x
    const dy = y - origin.y
    const ahead = dx * direction.x + dy * direction.y
    const aside = Math.abs(dx * direction.y) + Math.abs(dy * direction.x)
    if (ahead <= 1) continue
    const score = ahead + aside * 2
    if (score < bestScore) {
      best = candidate
      bestScore = score
    }
  }
  return best
}
