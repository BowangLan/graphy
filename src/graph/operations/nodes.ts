import { Effect } from 'effect'
import { isDerivedKey } from '../derived-attributes'
import {
  isEntityNode,
  type MindMapEdge,
  type MindMapNode,
  type NodeAppearance,
  type NodeData,
} from '../model'
import {
  findNode,
  updateNodes,
  type NodeNotFound,
  type Operation,
} from '../operation'
import { getSelectedNodeIds, moveSelection, type GraphState } from '../state'

/** The nodes a change to one node applies to: its whole group if selected. */
function getAffectedIds({ selection }: GraphState, id: string) {
  const selected = getSelectedNodeIds(selection)
  return new Set(selected.includes(id) ? selected : [id])
}

/** Adds a node, optionally under a parent, and starts editing it. */
export const addNode =
  (node: MindMapNode, edge?: MindMapEdge): Operation =>
  ({ document, selection }) =>
    Effect.succeed({
      document: {
        ...document,
        nodes: [...document.nodes, node],
        edges: edge ? [...document.edges, edge] : document.edges,
      },
      selection: moveSelection(selection, node.id),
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
    const current = yield* findNode(state.document, id)
    let stored = data
    if ('properties' in data && isEntityNode(current)) {
      const properties = data.properties.filter((p) => !p.derivedValues)
      if (
        properties.some(
          (p) =>
            isDerivedKey(state.document, current.type, p.key) &&
            !current.data.properties.some((old) => old.key === p.key),
        )
      )
        return state
      if (properties.length !== data.properties.length)
        stored = { ...data, properties }
    }
    return updateNodes(
      state,
      new Set([id]),
      // Each node type's Content only ever returns its own data type.
      (node) => ({ ...node, data: stored }) as MindMapNode,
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

/** Sets or clears freeform markdown/plain notes on an entity node. */
export const setEntityNotes = (
  id: string,
  notes: string,
): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const node = yield* findNode(state.document, id)
    if (!isEntityNode(node)) return state
    const nextNotes = notes.length > 0 ? notes : undefined
    if (node.data.notes === nextNotes) return state
    return updateNodes(state, new Set([id]), (candidate) => {
      if (!isEntityNode(candidate)) return candidate
      const nextData =
        nextNotes !== undefined
          ? { ...candidate.data, notes: nextNotes }
          : {
              label: candidate.data.label,
              properties: candidate.data.properties,
            }
      return { ...candidate, data: nextData }
    })
  })
