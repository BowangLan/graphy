import { Effect } from 'effect'
import type { Point } from '../../geometry'
import { center } from '../geometry'
import { getNodeRect } from '../layout'
import { computeFocusPositions } from '../layouts/focus'
import {
  findNode,
  GraphEnvironment,
  type NodeNotFound,
  type Operation,
  updateNodes,
} from '../operation'

const MIN_MOVE = 0.01

/**
 * Relayouts the map around `focusId`, keeping that node centered where it is:
 * incoming nodes grouped by entity type on the left, outgoing on the right,
 * bidirectional above/below, and optionally scattering unrelated nodes around.
 */
export const focusNode = (
  focusId: string,
  options: { scatterOthers?: boolean } = {},
): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const { document } = state
    const target = yield* findNode(document, focusId)
    const { heightOf } = yield* GraphEnvironment

    const sizeOf = (node: typeof target) => {
      const { width, height } = getNodeRect(node, heightOf)
      return { width, height }
    }

    const anchor = center(getNodeRect(target, heightOf))
    const localPositions = computeFocusPositions(
      document,
      target,
      sizeOf,
      options,
    )

    const moves = new Map<string, Point>()
    for (const node of document.nodes) {
      const local = localPositions.get(node.id)
      if (!local) continue
      const x = local.x + anchor.x
      const y = local.y + anchor.y
      if (Math.hypot(x - node.x, y - node.y) >= MIN_MOVE) {
        moves.set(node.id, { x, y })
      }
    }

    if (!moves.size) return state
    return updateNodes(state, new Set(moves.keys()), (node) => ({
      ...node,
      ...moves.get(node.id),
    }))
  })

/** Restores nodes to previously saved positions, skipping unchanged or missing ones. */
export const restorePositions =
  (positions: ReadonlyMap<string, Point>): Operation =>
  (state) => {
    const moves = new Map<string, Point>()
    for (const node of state.document.nodes) {
      const saved = positions.get(node.id)
      if (!saved) continue
      if (Math.hypot(saved.x - node.x, saved.y - node.y) >= MIN_MOVE) {
        moves.set(node.id, saved)
      }
    }
    if (!moves.size) return Effect.succeed(state)
    return Effect.succeed(
      updateNodes(state, new Set(moves.keys()), (node) => ({
        ...node,
        ...moves.get(node.id),
      })),
    )
  }
