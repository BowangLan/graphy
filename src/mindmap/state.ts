import type {
  EdgeEnd,
  MindMapDocument,
  MindMapEdge,
  MindMapNode,
  NodeAppearance,
  NodeData,
  Selection,
} from './types'

export type MindMapState = {
  document: MindMapDocument
  selection: Selection
  /** Always the only selected node when set. Keeps its data from before the edit. */
  editing: { id: string; original: NodeData } | null
}

export type MindMapAction =
  /** Adds a node, optionally under a parent, and starts editing it. */
  | { type: 'add-node'; node: MindMapNode; edge?: MindMapEdge }
  /** Moves the rest of the selection along if the node is part of it. */
  | { type: 'move-node'; id: string; x: number; y: number }
  | { type: 'set-data'; id: string; data: NodeData }
  /** Applies to the rest of the selection if the node is part of it. */
  | {
      type: 'set-appearance'
      id: string
      change: Partial<NodeAppearance>
    }
  | { type: 'connect'; edge: MindMapEdge }
  | { type: 'select'; selection: Selection }
  | { type: 'toggle-node'; id: string }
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

export function selectNodes(ids: readonly string[]): Selection {
  return ids.length ? { kind: 'nodes', ids } : null
}

export function getSelectedNodeIds(selection: Selection): readonly string[] {
  return selection?.kind === 'nodes' ? selection.ids : []
}

/** The nodes an action on one node applies to: its whole group if selected. */
function getAffectedIds(selection: Selection, id: string) {
  const selected = getSelectedNodeIds(selection)
  return new Set(selected.includes(id) ? selected : [id])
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
        selection: selectNodes([action.node.id]),
        editing: { id: action.node.id, original: action.node.data },
      }

    case 'move-node': {
      const dragged = nodes.find(({ id }) => id === action.id)
      if (!dragged) return state
      const dx = action.x - dragged.x
      const dy = action.y - dragged.y
      const moving = getAffectedIds(selection, dragged.id)
      return {
        ...state,
        document: {
          ...document,
          nodes: nodes.map((node) =>
            moving.has(node.id)
              ? { ...node, x: node.x + dx, y: node.y + dy }
              : node,
          ),
        },
      }
    }

    case 'set-data':
      return { ...state, document: setData(document, action.id, action.data) }

    case 'set-appearance': {
      const affected = getAffectedIds(selection, action.id)
      return {
        ...state,
        document: {
          ...document,
          nodes: nodes.map((node) =>
            affected.has(node.id)
              ? {
                  ...node,
                  appearance: { ...node.appearance, ...action.change },
                }
              : node,
          ),
        },
      }
    }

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

    case 'toggle-node': {
      const ids = getSelectedNodeIds(selection)
      return {
        ...state,
        selection: selectNodes(
          ids.includes(action.id)
            ? ids.filter((id) => id !== action.id)
            : [...ids, action.id],
        ),
        editing: null,
      }
    }

    case 'edit': {
      const node = nodes.find(({ id }) => id === action.id)
      if (!node || state.editing?.id === node.id) return state
      return {
        ...state,
        selection: selectNodes([node.id]),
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
      if (selection.kind === 'edge') {
        return {
          document: {
            nodes,
            edges: edges.filter((edge) => edge.id !== selection.id),
          },
          selection: null,
          editing: null,
        }
      }
      const { ids } = selection
      const removed = new Set(ids)
      const parentId =
        ids.length === 1 && getParentEdge(document, ids[0])?.from.nodeId
      return {
        document: {
          nodes: nodes.filter((node) => !removed.has(node.id)),
          edges: edges.filter(
            (edge) =>
              !removed.has(edge.from.nodeId) && !removed.has(edge.to.nodeId),
          ),
        },
        selection: parentId ? selectNodes([parentId]) : null,
        editing: null,
      }
    }
  }
}
