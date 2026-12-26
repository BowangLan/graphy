import { Effect } from 'effect'
import { findAttribute, normalizeKey, valueError } from '../attributes'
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

function applyEntityProperty(
  node: MindMapNode,
  key: string,
  value: string,
  declared: boolean,
): MindMapNode {
  if (!isEntityNode(node)) return node
  const index = node.data.properties.findIndex((prop) =>
    declared ? normalizeKey(prop.key) === normalizeKey(key) : prop.key === key,
  )
  if (index !== -1) {
    if (node.data.properties[index].value === value) return node
    const properties = node.data.properties.map((prop, i) =>
      i === index ? { ...prop, value } : prop,
    )
    return { ...node, data: { ...node.data, properties } }
  }
  return {
    ...node,
    data: {
      ...node.data,
      properties: [...node.data.properties, { key, value }],
    },
  }
}

/** Sets or updates a single key-value property on an entity node. */
export const setEntityProperty = (
  id: string,
  key: string,
  value: string,
): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const node = yield* findNode(state.document, id)
    const trimmedKey = key.trim()
    if (!trimmedKey || !isEntityNode(node)) return state
    const field = findAttribute(state.document, node.type, trimmedKey)
    if (field?.kind === 'relationship' || valueError(field, value)) return state
    const updated = applyEntityProperty(
      node,
      field?.key ?? trimmedKey,
      value,
      !!field,
    )
    if (updated === node) return state
    return updateNodes(state, new Set([id]), () => updated)
  })

/** Removes a key-value property from an entity node. */
export const removeEntityProperty = (
  id: string,
  key: string,
): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const node = yield* findNode(state.document, id)
    if (!isEntityNode(node)) return state
    const field = findAttribute(state.document, node.type, key)
    const matches = (name: string) =>
      field ? normalizeKey(name) === normalizeKey(key) : name === key
    if (!node.data.properties.some((prop) => matches(prop.key))) return state
    return updateNodes(state, new Set([id]), (candidate) =>
      isEntityNode(candidate)
        ? {
            ...candidate,
            data: {
              ...candidate.data,
              properties: candidate.data.properties.filter(
                (prop) => !matches(prop.key),
              ),
            },
          }
        : candidate,
    )
  })

/** Sets or updates a property across multiple entity nodes in one atomic step. */
export const batchSetProperty = (
  ids: readonly string[],
  key: string,
  value: string,
): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const trimmedKey = key.trim()
    if (!trimmedKey || ids.length === 0) return state
    const targetIds = new Set<string>()
    for (const id of ids) {
      const node = yield* findNode(state.document, id)
      const field = findAttribute(state.document, node.type, trimmedKey)
      if (field?.kind === 'relationship' || valueError(field, value))
        return state
      targetIds.add(id)
    }
    let changed = false
    const nextNodes = state.document.nodes.map((node) => {
      if (!targetIds.has(node.id)) return node
      const field = findAttribute(state.document, node.type, trimmedKey)
      const updated = applyEntityProperty(
        node,
        field?.key ?? trimmedKey,
        value,
        !!field,
      )
      if (updated !== node) changed = true
      return updated
    })
    if (!changed) return state
    return {
      ...state,
      document: { ...state.document, nodes: nextNodes },
    }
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
