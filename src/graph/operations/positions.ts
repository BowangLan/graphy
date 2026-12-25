import { Effect } from 'effect'
import type { Point } from '../../geometry'
import { type Operation, updateNodes } from '../operation'
import type { GraphState } from '../state'

/** Smaller moves are rounding errors from applying the same layout again. */
export const MIN_LAYOUT_MOVE = 0.01

/**
 * Applies target positions to nodes in `state`, skipping moves smaller than
 * `MIN_LAYOUT_MOVE` and returning the exact same state if nothing changed.
 */
export function applyNodePositions(
  state: GraphState,
  positions: ReadonlyMap<string, Point>,
): GraphState {
  const moves = new Map<string, Point>()
  for (const node of state.document.nodes) {
    const target = positions.get(node.id)
    if (!target) continue
    if (Math.hypot(target.x - node.x, target.y - node.y) >= MIN_LAYOUT_MOVE) {
      moves.set(node.id, target)
    }
  }
  if (!moves.size) return state
  return updateNodes(state, new Set(moves.keys()), (node) => ({
    ...node,
    ...moves.get(node.id),
  }))
}

/** Moves nodes to explicit target positions, ignoring negligible deltas. */
export const setNodePositions =
  (positions: ReadonlyMap<string, Point>): Operation =>
  (state) =>
    Effect.succeed(applyNodePositions(state, positions))
