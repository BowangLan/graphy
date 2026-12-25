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

/** Selects one node, keeping the focus layout if it was asked for. */
export function moveSelection(selection: Selection, id: string): Selection {
  return selection?.kind === 'nodes' && selection.focused
    ? { kind: 'nodes', ids: [id], focused: true }
    : selectionOf([id])
}

/**
 * The node the focus layout centers on, which is always the only selected one.
 * With `focusOnSelect`, any single node counts unless a selection box picked it.
 * Without, only one the focus layout was asked for.
 */
export function getFocusedNodeId(
  selection: Selection,
  focusOnSelect: boolean,
): string | null {
  if (selection?.kind !== 'nodes' || selection.ids.length !== 1) return null
  const isFocused = selection.focused || (focusOnSelect && !selection.boxed)
  return isFocused ? selection.ids[0] : null
}
