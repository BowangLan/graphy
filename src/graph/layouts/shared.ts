import type { Rect, Size } from '../../geometry'
import type { EntityTypeConfig, MindMapNode } from '../model'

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
