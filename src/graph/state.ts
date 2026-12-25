import type {
  MindMapDocument,
  NodeData,
  Selection,
} from './model'

export type GraphState = {
  document: MindMapDocument
  selection: Selection
  /** Always the only selected node when set. Keeps its data from before the edit. */
  editing: { id: string; original: NodeData } | null
}

export function createGraphState(document: MindMapDocument): GraphState {
  const [first] = document.nodes
  return {
    document,
    selection: first ? selectionOf([first.id]) : null,
    editing: null,
  }
}

/** The edge from a node's parent. If it has several, the oldest wins. */
export function getParentEdge({ edges }: MindMapDocument, nodeId: string) {
  return edges.find((edge) => edge.to.nodeId === nodeId)
}

export function selectionOf(ids: readonly string[]): Selection {
  return ids.length ? { kind: 'nodes', ids } : null
}

/** Not for use as a store selector: it can return a new array each time. */
export function getSelectedNodeIds(selection: Selection): readonly string[] {
  return selection?.kind === 'nodes' ? selection.ids : []
}

/**
 * The node the focus layout centers on: the only selected one, unless a
 * selection box picked it.
 */
export function getFocusedNodeId(selection: Selection): string | null {
  if (selection?.kind !== 'nodes' || selection.boxed) return null
  return selection.ids.length === 1 ? selection.ids[0] : null
}
