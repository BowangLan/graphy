import type { Point, Rect, Size } from '../../geometry'
import { center } from '../geometry'
import type { MindMapDocument, MindMapNode } from '../model'

const MAX_ITERATIONS = 48

function overlapAmount(a: Rect, b: Rect, margin: number): { dx: number; dy: number } | null {
  const overlapX =
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) + margin
  const overlapY =
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) + margin
  if (overlapX <= 0 || overlapY <= 0) return null
  return { dx: overlapX, dy: overlapY }
}

/**
 * Iteratively parts neighbors away from `expandedRect` using AABB separation
 * while keeping `unfoldedId` anchored and leaving non-colliding nodes untouched.
 */
export function computePartWatersPositions(
  doc: MindMapDocument,
  unfoldedId: string,
  expandedRect: Rect,
  sizeOf: (node: MindMapNode) => Size,
  margin = 28,
): Map<string, Point> {
  const rects = new Map<string, Rect>()
  const displaced = new Set<string>()
  const anchorCenter = center(expandedRect)

  for (const node of doc.nodes) {
    if (node.id === unfoldedId) {
      rects.set(node.id, { ...expandedRect })
    } else {
      const size = sizeOf(node)
      rects.set(node.id, { x: node.x, y: node.y, ...size })
    }
  }

  const otherIds = doc.nodes
    .filter((node) => node.id !== unfoldedId)
    .map((node) => node.id)

  for (let iter = 0; iter < MAX_ITERATIONS; iter += 1) {
    let movedAny = false

    // 1. Push any node colliding with the fixed expandedRect outward.
    for (const id of otherIds) {
      const rect = rects.get(id)!
      const overlap = overlapAmount(expandedRect, rect, margin)
      if (!overlap) continue

      const nodeCenter = center(rect)
      const vx = nodeCenter.x - anchorCenter.x
      const vy = nodeCenter.y - anchorCenter.y

      if (overlap.dx <= overlap.dy) {
        const sign = vx >= 0 ? 1 : -1
        rect.x += sign * overlap.dx
      } else {
        const sign = vy >= 0 ? 1 : -1
        rect.y += sign * overlap.dy
      }
      displaced.add(id)
      movedAny = true
    }

    // 2. Cascade separation between displaced nodes and any neighbor they collide with.
    for (let i = 0; i < otherIds.length; i += 1) {
      const idA = otherIds[i]
      const rectA = rects.get(idA)!
      for (let j = i + 1; j < otherIds.length; j += 1) {
        const idB = otherIds[j]
        if (!displaced.has(idA) && !displaced.has(idB)) continue

        const rectB = rects.get(idB)!
        const overlap = overlapAmount(rectA, rectB, margin)
        if (!overlap) continue

        const centerA = center(rectA)
        const centerB = center(rectB)
        const dx = centerB.x - centerA.x
        const dy = centerB.y - centerA.y

        // Push outward along minimum penetration axis.
        if (overlap.dx <= overlap.dy) {
          const sign =
            dx !== 0
              ? dx > 0
                ? 1
                : -1
              : centerB.x >= anchorCenter.x
                ? 1
                : -1
          if (displaced.has(idA) && !displaced.has(idB)) {
            rectB.x += sign * overlap.dx
            displaced.add(idB)
          } else if (!displaced.has(idA) && displaced.has(idB)) {
            rectA.x -= sign * overlap.dx
            displaced.add(idA)
          } else {
            rectA.x -= (sign * overlap.dx) / 2
            rectB.x += (sign * overlap.dx) / 2
          }
        } else {
          const sign =
            dy !== 0
              ? dy > 0
                ? 1
                : -1
              : centerB.y >= anchorCenter.y
                ? 1
                : -1
          if (displaced.has(idA) && !displaced.has(idB)) {
            rectB.y += sign * overlap.dy
            displaced.add(idB)
          } else if (!displaced.has(idA) && displaced.has(idB)) {
            rectA.y -= sign * overlap.dy
            displaced.add(idA)
          } else {
            rectA.y -= (sign * overlap.dy) / 2
            rectB.y += (sign * overlap.dy) / 2
          }
        }

        movedAny = true
      }
    }

    if (!movedAny) break
  }

  const positions = new Map<string, Point>()
  for (const node of doc.nodes) {
    const rect = rects.get(node.id)!
    positions.set(node.id, { x: rect.x, y: rect.y })
  }
  return positions
}
