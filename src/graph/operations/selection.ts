import { Effect } from 'effect'
import type { Point, Rect } from '../../geometry'
import { findInDirection, intersects } from '../geometry'
import { getNodeRect } from '../layout'
import type { Selection } from '../model'
import {
  findNode,
  GraphEnvironment,
  type NodeNotFound,
  type Operation,
} from '../operation'
import {
  getParentEdge,
  getSelectedNodeIds,
  moveSelection,
  selectionOf,
} from '../state'

/** Also stops editing. */
export const select =
  (selection: Selection): Operation =>
  (state) =>
    Effect.succeed({ ...state, selection, editing: null })

export const selectNodes = (ids: readonly string[]) => select(selectionOf(ids))

/** Selects one node, keeping the focus layout if it was asked for. */
export const moveSelectionTo =
  (id: string): Operation =>
  (state) =>
    select(moveSelection(state.selection, id))(state)

/**
 * What a plain click on `target` does. With something else selected it only
 * clears that, so selecting the target takes another click.
 */
export const clickSelect =
  (target: Selection): Operation =>
  (state) => {
    const { selection } = state
    if (selection && !isWithin(selection, target)) return select(null)(state)
    return target?.kind === 'nodes' && target.ids.length === 1
      ? moveSelectionTo(target.ids[0])(state)
      : select(target)(state)
  }

function isWithin(selection: Selection, target: Selection) {
  if (target?.kind === 'edge') {
    return selection?.kind === 'edge' && selection.id === target.id
  }
  const selectedIds = getSelectedNodeIds(selection)
  return target !== null && target.ids.every((id) => selectedIds.includes(id))
}

/** Asks for the focus layout around the only selected node, or leaves it. */
export const toggleFocus = (): Operation => (state) => {
  const { selection } = state
  if (selection?.kind !== 'nodes' || selection.ids.length !== 1) {
    return Effect.succeed(state)
  }
  const { ids, focused } = selection
  return select(
    focused ? selectionOf(ids) : { kind: 'nodes', ids, focused: true },
  )(state)
}

export const selectAll = (): Operation => (state) =>
  selectNodes(state.document.nodes.map(({ id }) => id))(state)

/** Adds a node to the selection, or removes it. */
export const toggleNode = (id: string): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    yield* findNode(state.document, id)
    const ids = getSelectedNodeIds(state.selection)
    return yield* selectNodes(
      ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id],
    )(state)
  })

/**
 * Selects every node the rect touches, after the ones in `baseIds`. Marks the
 * selection as boxed, unless it already has exactly these nodes.
 */
export const selectInRect = (
  rect: Rect,
  baseIds: readonly string[] = [],
  visibleIds?: ReadonlySet<string>,
): Operation =>
  Effect.fnUntraced(function* (state) {
    const { heightOf } = yield* GraphEnvironment
    const hits = state.document.nodes
      .filter(
        (node) =>
          (!visibleIds || visibleIds.has(node.id)) &&
          !baseIds.includes(node.id) &&
          intersects(rect, getNodeRect(node, heightOf)),
      )
      .map(({ id }) => id)
    const ids = [...baseIds, ...hits]
    const current = getSelectedNodeIds(state.selection)
    const isUnchanged =
      ids.length > 0 &&
      ids.length === current.length &&
      ids.every((id, index) => id === current[index])
    if (isUnchanged) return yield* select(state.selection)(state)
    return yield* select(
      ids.length ? { kind: 'nodes', ids, boxed: true } : null,
    )(state)
  })

/** Moves the selection to the nearest node, from the latest selected one. */
export const selectInDirection = (
  direction: Point,
  visibleIds?: ReadonlySet<string>,
): Operation =>
  Effect.fnUntraced(function* (state) {
    const { heightOf } = yield* GraphEnvironment
    const candidates = state.document.nodes
      .filter((node) => !visibleIds || visibleIds.has(node.id))
      .map((node) => ({
        id: node.id,
        rect: getNodeRect(node, heightOf),
      }))
    const latestId = getSelectedNodeIds(state.selection).at(-1)
    const from = candidates.find(({ id }) => id === latestId)
    const next = from && findInDirection(from.rect, candidates, direction)
    return next ? yield* moveSelectionTo(next.id)(state) : state
  })

/** Deletes specific nodes and their incident edges. Selects the parent when deleting a single selected node. */
export const deleteNodes =
  (ids: readonly string[]): Operation =>
  (state) => {
    if (ids.length === 0) return Effect.succeed(state)
    const { document, selection, editing } = state
    const { nodes, edges } = document
    const removed = new Set(ids)
    const remainingNodes = nodes.filter((node) => !removed.has(node.id))
    if (remainingNodes.length === nodes.length) return Effect.succeed(state)
    const remainingEdges = edges.filter(
      (edge) => !removed.has(edge.from.nodeId) && !removed.has(edge.to.nodeId),
    )
    const selectedIds = getSelectedNodeIds(selection)
    const isDeletingSingleSelected =
      ids.length === 1 && selectedIds.length === 1 && selectedIds[0] === ids[0]
    const parentId = isDeletingSingleSelected
      ? getParentEdge(document, ids[0])?.from.nodeId
      : undefined
    const nextSelection = parentId
      ? selectionOf([parentId])
      : selection?.kind === 'nodes'
        ? selectionOf(selection.ids.filter((id) => !removed.has(id)))
        : selection?.kind === 'edge' &&
            !remainingEdges.some((edge) => edge.id === selection.id)
          ? null
          : selection
    return Effect.succeed({
      document: {
        ...document,
        nodes: remainingNodes,
        edges: remainingEdges,
      },
      selection: nextSelection,
      editing: editing && removed.has(editing.id) ? null : editing,
    })
  }

/** Selects the parent after deleting a single node. */
export const deleteSelection = (): Operation => (state) => {
  const { document, selection } = state
  const { edges } = document
  if (!selection) return Effect.succeed(state)
  if (selection.kind === 'edge') {
    return Effect.succeed({
      document: {
        ...document,
        edges: edges.filter((edge) => edge.id !== selection.id),
      },
      selection: null,
      editing: null,
    })
  }
  return deleteNodes(selection.ids)(state)
}
