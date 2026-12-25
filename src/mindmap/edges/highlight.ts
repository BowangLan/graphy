import type { MindMapEdge, Selection } from '../../graph/model'
import { getSelectedNodeIds } from '../../graph/state'

/** What the pointer is over. */
export type Hovered = { kind: 'node' | 'edge'; id: string } | null

export type HighlightExtra = {
  /** Specific edges forced into highlight (e.g. Provenance Beams, Path Ribbons). */
  forcedEdgeIds?: ReadonlySet<string> | null
  /** Additional nodes whose incident edges stand out (e.g. Drag-Tension). */
  activeNodeIds?: ReadonlySet<string> | null
}

/**
 * Returns a test for edges that stand out: those of the selected nodes and the
 * hovered one, an edge that's hovered itself, and any forced edges or active
 * nodes provided in `extra`.
 */
export function createHighlightTest(
  selection: Selection,
  hovered: Hovered,
  extra?: HighlightExtra,
) {
  const nodeIds = new Set(getSelectedNodeIds(selection))
  if (hovered?.kind === 'node') nodeIds.add(hovered.id)
  if (extra?.activeNodeIds) {
    for (const id of extra.activeNodeIds) nodeIds.add(id)
  }
  const edgeId = hovered?.kind === 'edge' ? hovered.id : null
  const forcedEdgeIds = extra?.forcedEdgeIds ?? null
  return ({ id, from, to }: MindMapEdge) =>
    id === edgeId ||
    Boolean(forcedEdgeIds?.has(id)) ||
    nodeIds.has(from.nodeId) ||
    nodeIds.has(to.nodeId)
}
