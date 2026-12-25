import type { Point, Rect } from '../../geometry'
import type { MindMapEdge, MindMapNode } from '../../graph/model'

/** Lane separation in world pixels for converging active edges. */
export const CORRIDOR_LANE_STEP = 8
const MAX_LANE_OFFSET = 28

/** World-space square window for Hold-`X` X-Ray Aperture. */
export type Aperture = {
  center: Point
  halfSize: number
}

export type LabelBox = {
  id: string
  x: number
  y: number
  width: number
  height: number
}

/**
 * Computes symmetric corridor lane offsets (±8px increments) for edges sharing
 * a source or target node so converging paths separate cleanly. Pass every
 * visible edge: offsets depend on the whole set, so passing only the
 * highlighted ones would move edges as the highlight changes.
 */
export function computeLaneOffsets(
  edges: readonly MindMapEdge[],
  nodeById?: ReadonlyMap<string, MindMapNode>,
): Map<string, number> {
  const byTarget = new Map<string, MindMapEdge[]>()
  const bySource = new Map<string, MindMapEdge[]>()

  for (const edge of edges) {
    let targetGroup = byTarget.get(edge.to.nodeId)
    if (!targetGroup) {
      targetGroup = []
      byTarget.set(edge.to.nodeId, targetGroup)
    }
    targetGroup.push(edge)

    let sourceGroup = bySource.get(edge.from.nodeId)
    if (!sourceGroup) {
      sourceGroup = []
      bySource.set(edge.from.nodeId, sourceGroup)
    }
    sourceGroup.push(edge)
  }

  const targetOffset = new Map<string, { size: number; offset: number }>()
  const sourceOffset = new Map<string, { size: number; offset: number }>()

  const assignGroup = (
    groups: Map<string, MindMapEdge[]>,
    out: Map<string, { size: number; offset: number }>,
    otherNodeId: (edge: MindMapEdge) => string,
  ) => {
    for (const group of groups.values()) {
      if (group.length <= 1) continue
      const sorted = [...group].sort((a, b) => {
        const ya = nodeById?.get(otherNodeId(a))?.y ?? 0
        const yb = nodeById?.get(otherNodeId(b))?.y ?? 0
        if (ya !== yb) return ya - yb
        return a.id.localeCompare(b.id)
      })
      const mid = (sorted.length - 1) / 2
      for (let i = 0; i < sorted.length; i++) {
        const raw = (i - mid) * CORRIDOR_LANE_STEP
        const clamped = Math.max(-MAX_LANE_OFFSET, Math.min(MAX_LANE_OFFSET, raw))
        out.set(sorted[i].id, { size: sorted.length, offset: clamped })
      }
    }
  }

  assignGroup(byTarget, targetOffset, (edge) => edge.from.nodeId)
  assignGroup(bySource, sourceOffset, (edge) => edge.to.nodeId)

  const result = new Map<string, number>()
  for (const edge of edges) {
    const t = targetOffset.get(edge.id)
    const s = sourceOffset.get(edge.id)
    if (t && s) {
      result.set(edge.id, t.size >= s.size ? t.offset : s.offset)
    } else if (t) {
      result.set(edge.id, t.offset)
    } else if (s) {
      result.set(edge.id, s.offset)
    }
  }
  return result
}

/**
 * Runs a fast 1D vertical repulsion pass over label boxes so horizontally
 * overlapping edge labels never collide vertically.
 */
export function resolveLabelCollisions<T extends LabelBox>(
  labels: readonly T[],
  padding = 3,
  maxPasses = 6,
): T[] {
  if (labels.length <= 1) return labels.map((label) => ({ ...label }))
  const resolved = labels.map((label) => ({ ...label }))
  resolved.sort((a, b) => a.y - b.y || a.x - b.x)

  for (let pass = 0; pass < maxPasses; pass++) {
    let moved = false
    for (let i = 0; i < resolved.length; i++) {
      const a = resolved[i]
      for (let j = i + 1; j < resolved.length; j++) {
        const b = resolved[j]
        const minY = (a.height + b.height) / 2 + padding
        const dy = b.y - a.y
        if (dy >= minY) break

        const minX = (a.width + b.width) / 2 + padding
        if (Math.abs(a.x - b.x) >= minX) continue

        const push = (minY - dy) / 2
        a.y -= push
        b.y += push
        moved = true
      }
    }
    if (!moved) break
    resolved.sort((a, b) => a.y - b.y || a.x - b.x)
  }

  return resolved
}

function segmentIntersectsSquare(
  a: Point,
  b: Point,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): boolean {
  let t0 = 0
  let t1 = 1
  const dx = b.x - a.x
  const dy = b.y - a.y

  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0
    const r = q / p
    if (p < 0) {
      if (r > t1) return false
      if (r > t0) t0 = r
    } else {
      if (r < t0) return false
      if (r < t1) t1 = r
    }
    return true
  }

  return (
    clip(-dx, a.x - minX) &&
    clip(dx, maxX - a.x) &&
    clip(-dy, a.y - minY) &&
    clip(dy, maxY - a.y)
  )
}

/** Whether any part of a node's rect is inside the X-Ray Aperture square. */
export function rectIntersectsAperture(
  rect: Rect,
  { center, halfSize }: Aperture,
): boolean {
  return (
    rect.x <= center.x + halfSize &&
    rect.x + rect.width >= center.x - halfSize &&
    rect.y <= center.y + halfSize &&
    rect.y + rect.height >= center.y - halfSize
  )
}

/**
 * Fast O(1) float check testing whether an edge (approximated by its endpoints
 * and midpoint) intersects the Hold-`X` X-Ray Aperture square.
 */
export function edgeIntersectsAperture(
  from: Point,
  midpoint: Point,
  to: Point,
  aperture: Aperture,
): boolean {
  const minX = aperture.center.x - aperture.halfSize
  const maxX = aperture.center.x + aperture.halfSize
  const minY = aperture.center.y - aperture.halfSize
  const maxY = aperture.center.y + aperture.halfSize

  // Fast AABB reject.
  const ex0 = Math.min(from.x, midpoint.x, to.x)
  const ex1 = Math.max(from.x, midpoint.x, to.x)
  const ey0 = Math.min(from.y, midpoint.y, to.y)
  const ey1 = Math.max(from.y, midpoint.y, to.y)
  if (ex1 < minX || ex0 > maxX || ey1 < minY || ey0 > maxY) return false

  return (
    segmentIntersectsSquare(from, midpoint, minX, maxX, minY, maxY) ||
    segmentIntersectsSquare(midpoint, to, minX, maxX, minY, maxY)
  )
}

function closestPointOnSegment(a: Point, b: Point, target: Point): Point {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return a
  const t = Math.max(
    0,
    Math.min(1, ((target.x - a.x) * dx + (target.y - a.y) * dy) / lenSq),
  )
  return { x: a.x + dx * t, y: a.y + dy * t }
}

/**
 * Returns the label anchor point for an aperture-lifted edge: uses the
 * geometric midpoint when inside the aperture, otherwise the closest point on
 * the edge's `(from -> midpoint -> to)` chord to the aperture center.
 */
export function getApertureLabelPoint(
  from: Point,
  midpoint: Point,
  to: Point,
  aperture: Aperture,
): Point {
  const { center, halfSize } = aperture
  if (
    Math.abs(midpoint.x - center.x) <= halfSize &&
    Math.abs(midpoint.y - center.y) <= halfSize
  ) {
    return midpoint
  }
  const p1 = closestPointOnSegment(from, midpoint, center)
  const p2 = closestPointOnSegment(midpoint, to, center)
  const d1 = (p1.x - center.x) ** 2 + (p1.y - center.y) ** 2
  const d2 = (p2.x - center.x) ** 2 + (p2.y - center.y) ** 2
  return d1 <= d2 ? p1 : p2
}
