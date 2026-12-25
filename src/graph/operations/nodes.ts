import { Effect } from 'effect'
import type { MindMapEdge, MindMapNode, NodeAppearance, NodeData } from '../model'
import { findNode, updateNodes, type NodeNotFound, type Operation } from '../operation'
import { getSelectedNodeIds, selectionOf, type GraphState } from '../state'

/** The nodes a change to one node applies to: its whole group if selected. */
function getAffectedIds({ selection }: GraphState, id: string) {
  const selected = getSelectedNodeIds(selection)
  return new Set(selected.includes(id) ? selected : [id])
}

/** Adds a node, optionally under a parent, and starts editing it. */
export const addNode =
  (node: MindMapNode, edge?: MindMapEdge): Operation =>
  ({ document }) =>
    Effect.succeed({
      document: {
        ...document,
        nodes: [...document.nodes, node],
        edges: edge ? [...document.edges, edge] : document.edges,
      },
      selection: selectionOf([node.id]),
      editing: { id: node.id, original: node.data },
    })

/** Moves the rest of the selection along if the node is part of it. */
export const moveNode = (
  id: string,
  x: number,
  y: number,
): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const dragged = yield* findNode(state.document, id)
    const dx = x - dragged.x
    const dy = y - dragged.y
    if (dx === 0 && dy === 0) return state
    return updateNodes(state, getAffectedIds(state, id), (node) => ({
      ...node,
      x: node.x + dx,
      y: node.y + dy,
    }))
  })

export const setData = (id: string, data: NodeData): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    yield* findNode(state.document, id)
    return updateNodes(
      state,
      new Set([id]),
      // Each node type's Content only ever returns its own data type.
      (node) => ({ ...node, data }) as MindMapNode,
    )
  })

/** Applies to the rest of the selection if the node is part of it. */
export const setAppearance = (
  id: string,
  change: Partial<NodeAppearance>,
): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    yield* findNode(state.document, id)
    return updateNodes(state, getAffectedIds(state, id), (node) => ({
      ...node,
      appearance: { ...node.appearance, ...change },
    }))
  })
