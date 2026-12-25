import type { MindMapEdge, Selection } from '../../graph/model'
import { getSelectedNodeIds } from '../../graph/state'

/** What the pointer is over. */
export type Hovered = { kind: 'node' | 'edge'; id: string } | null

/**
 * Returns a test for edges that stand out: those of the selected nodes and the
 * hovered one, and an edge that's hovered itself.
 */
export function createHighlightTest(selection: Selection, hovered: Hovered) {
  const nodeIds = new Set(getSelectedNodeIds(selection))
  if (hovered?.kind === 'node') nodeIds.add(hovered.id)
  const edgeId = hovered?.kind === 'edge' ? hovered.id : null
  return ({ id, from, to }: MindMapEdge) =>
    id === edgeId || nodeIds.has(from.nodeId) || nodeIds.has(to.nodeId)
}
