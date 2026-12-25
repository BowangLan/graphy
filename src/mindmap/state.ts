import type {
  EdgeEnd,
  MindMapDocument,
  MindMapEdge,
  MindMapNode,
  NodeData,
  Selection,
} from './types'

export type MindMapState = {
  document: MindMapDocument
  selection: Selection
  /** Always the selected node when set. Keeps its data from before the edit. */
  editing: { id: string; original: NodeData } | null
}

export type MindMapAction =
  /** Adds a node, optionally under a parent, and starts editing it. */
  | { type: 'add-node'; node: MindMapNode; edge?: MindMapEdge }
  | { type: 'move-node'; id: string; x: number; y: number }
  | { type: 'set-data'; id: string; data: NodeData }
  | { type: 'connect'; edge: MindMapEdge }
  | { type: 'select'; selection: Selection }
  | { type: 'edit'; id: string }
  | { type: 'stop-editing'; id: string; revert?: boolean }
  | { type: 'delete-selection' }

export function createEdge(from: EdgeEnd, to: EdgeEnd): MindMapEdge {
  return { id: crypto.randomUUID(), type: 'curve', from, to }
}

/** The edge from a node's parent. If it has several, the oldest wins. */
export function getParentEdge({ edges }: MindMapDocument, nodeId: string) {
  return edges.find((edge) => edge.to.nodeId === nodeId)
}

function setData(
  document: MindMapDocument,
  id: string,
  data: NodeData,
): MindMapDocument {
  return {
    ...document,
    nodes: document.nodes.map((node) =>
      node.id === id
        ? // Each node type's Content only ever returns its own data type.
          ({ ...node, data } as MindMapNode)
        : node,
    ),
  }
}

export function reducer(
  state: MindMapState,
  action: MindMapAction,
): MindMapState {
  const { document, selection } = state
  const { nodes, edges } = document

  switch (action.type) {
    case 'add-node':
      return {
        document: {
          nodes: [...nodes, action.node],
          edges: action.edge ? [...edges, action.edge] : edges,
        },
        selection: { kind: 'node', id: action.node.id },
        editing: { id: action.node.id, original: action.node.data },
      }

    case 'move-node':
      return {
        ...state,
        document: {
          ...document,
          nodes: nodes.map((node) =>
            node.id === action.id
              ? { ...node, x: action.x, y: action.y }
              : node,
          ),
        },
      }

    case 'set-data':
      return { ...state, document: setData(document, action.id, action.data) }

    case 'connect': {
      const { from, to } = action.edge
      const isConnected = edges.some(
        (edge) =>
          (edge.from.nodeId === from.nodeId && edge.to.nodeId === to.nodeId) ||
          (edge.from.nodeId === to.nodeId && edge.to.nodeId === from.nodeId),
      )
      if (isConnected || from.nodeId === to.nodeId) return state
      return {
        ...state,
        document: { ...document, edges: [...edges, action.edge] },
      }
    }

    case 'select':
      return { ...state, selection: action.selection, editing: null }

    case 'edit': {
      const node = nodes.find(({ id }) => id === action.id)
      if (!node || state.editing?.id === node.id) return state
      return {
        ...state,
        selection: { kind: 'node', id: node.id },
        editing: { id: node.id, original: node.data },
      }
    }

    case 'stop-editing':
      if (state.editing?.id !== action.id) return state
      return {
        ...state,
        document: action.revert
          ? setData(document, action.id, state.editing.original)
          : document,
        editing: null,
      }

    case 'delete-selection': {
      if (!selection) return state
      const { id } = selection
      if (selection.kind === 'edge') {
        return {
          document: { nodes, edges: edges.filter((edge) => edge.id !== id) },
          selection: null,
          editing: null,
        }
      }
      const parentId = getParentEdge(document, id)?.from.nodeId
      return {
        document: {
          nodes: nodes.filter((node) => node.id !== id),
          edges: edges.filter(
            (edge) => edge.from.nodeId !== id && edge.to.nodeId !== id,
          ),
        },
        selection: parentId ? { kind: 'node', id: parentId } : null,
        editing: null,
      }
    }
  }
}
