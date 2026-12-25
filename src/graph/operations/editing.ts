import { Effect } from 'effect'
import { findNode, type NodeNotFound, type Operation } from '../operation'
import { moveSelection } from '../state'
import { setData } from './nodes'

export const edit = (id: string): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const node = yield* findNode(state.document, id)
    // Keep the original data if this node is already being edited.
    if (state.editing?.id === id) return state
    return {
      ...state,
      selection: moveSelection(state.selection, id),
      editing: { id, original: node.data },
    }
  })

/**
 * Does nothing if another node is being edited by now, as when adding a child
 * takes focus from the node being edited.
 */
export const stopEditing =
  (id: string): Operation =>
  (state) =>
    Effect.succeed(
      state.editing?.id === id ? { ...state, editing: null } : state,
    )

/** Stops editing and restores the data from before. */
export const cancelEditing = (id: string): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    if (state.editing?.id !== id) return state
    const reverted = yield* setData(id, state.editing.original)(state)
    return yield* stopEditing(id)(reverted)
  })
