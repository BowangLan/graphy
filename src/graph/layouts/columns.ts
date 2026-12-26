import type { Point, Size } from '../../geometry'
import type { MindMapNode } from '../model'
import type { Layout } from './types'

/** Leaves room for edges and their labels. */
const COLUMN_GAP = 160
const ROW_GAP = 20

/** One column per type, side by side and centered on the same line. */
export const columnsLayout: Layout = (groups) => {
  let x = 0
  return groups.map((group) => {
    const left = x
    x += Math.max(...group.map(({ width }) => width)) + COLUMN_GAP

    const height = group.reduce(
      (total, size) => total + size.height + ROW_GAP,
      -ROW_GAP,
    )
    let y = -height / 2
    return group.map((size) => {
      const top = y
      y += size.height + ROW_GAP
      return { x: left, y: top }
    })
  })
}

/**
 * Moves cards that grew down out of each other. Takes nodes of one type, and
 * only looks at ones stacked on the same left edge, so loose nodes stay put.
 * Returns the nodes that need to move.
 */
export function separateStack(
  nodes: readonly MindMapNode[],
  sizeOf: (node: MindMapNode) => Size,
): Map<string, Point> {
  const positions = new Map<string, Point>()
  const bottoms = new Map<number, number>()
  for (const node of [...nodes].sort((a, b) => a.y - b.y)) {
    const bottom = bottoms.get(node.x)
    const y =
      bottom !== undefined && node.y < bottom ? bottom + ROW_GAP : node.y
    if (y !== node.y) positions.set(node.id, { x: node.x, y })
    bottoms.set(node.x, y + sizeOf(node).height)
  }
  return positions
}
