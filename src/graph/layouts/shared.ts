import type { Point, Rect, Size } from '../../geometry'
import { center, centerOn, intersects } from '../geometry'
import type { EntityTypeConfig, MindMapNode } from '../model'

/** Clearance around the primary cluster before scattered nodes begin. */
const SCATTER_RING_PADDING = 140
const SCATTER_GAP: Size = { width: 48, height: 36 }
const SCATTER_STEP = 24
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

/** Groups nodes in the order the map lists its entity types, then any others. */
export function groupByEntityType(
  nodes: readonly MindMapNode[],
  entityTypes: readonly EntityTypeConfig[] = [],
): MindMapNode[][] {
  const groups = new Map<string, MindMapNode[]>(
    entityTypes.map(({ type }) => [type, []]),
  )
  for (const node of nodes) {
    const group = groups.get(node.type)
    if (group) group.push(node)
    else groups.set(node.type, [node])
  }
  return [...groups.values()].filter((group) => group.length > 0)
}

/** Whether two rectangles are closer than `gap` along both axes. */
export function isRectTooClose(a: Rect, b: Rect, gap: Size) {
  return (
    a.x < b.x + b.width + gap.width &&
    b.x < a.x + a.width + gap.width &&
    a.y < b.y + b.height + gap.height &&
    b.y < a.y + a.height + gap.height
  )
}

/**
 * Places `nodes` on a non-overlapping golden-angle ring outside `clusterBounds`.
 */
export function scatterAround(
  nodes: readonly MindMapNode[],
  sizeOf: (node: MindMapNode) => Size,
  clusterBounds: Rect,
  positions: Map<string, Point>,
  ringPadding = SCATTER_RING_PADDING,
) {
  if (!nodes.length) return
  const origin = center(clusterBounds)
  const keepOut: Rect = {
    x: clusterBounds.x - ringPadding,
    y: clusterBounds.y - ringPadding,
    width: clusterBounds.width + ringPadding * 2,
    height: clusterBounds.height + ringPadding * 2,
  }
  const placed: Rect[] = []

  nodes.forEach((node, index) => {
    const size = sizeOf(node)
    const angle = index * GOLDEN_ANGLE
    const dx = Math.cos(angle)
    const dy = Math.sin(angle)
    const rx =
      Math.abs(dx) > 1e-6
        ? (keepOut.width / 2 + size.width / 2) / Math.abs(dx)
        : Infinity
    const ry =
      Math.abs(dy) > 1e-6
        ? (keepOut.height / 2 + size.height / 2) / Math.abs(dy)
        : Infinity
    let radius = Math.min(rx, ry) + 8 + ((index * 37) % 5) * 18

    for (;;) {
      const corner = centerOn(size, {
        x: origin.x + dx * radius,
        y: origin.y + dy * radius,
      })
      const rect: Rect = { ...corner, ...size }
      if (
        !intersects(rect, keepOut) &&
        !placed.some((other) => isRectTooClose(rect, other, SCATTER_GAP))
      ) {
        placed.push(rect)
        positions.set(node.id, corner)
        return
      }
      radius += SCATTER_STEP
    }
  })
}
