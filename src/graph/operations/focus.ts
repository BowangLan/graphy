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
} from '../operation'
import { applyNodePositions, setNodePositions } from './positions'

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

    const targets = new Map<string, Point>()
    for (const [id, local] of localPositions) {
      targets.set(id, { x: local.x + anchor.x, y: local.y + anchor.y })
    }
    return applyNodePositions(state, targets)
  })

/** Restores nodes to previously saved positions, skipping unchanged or missing ones. */
export const restorePositions = (
  positions: ReadonlyMap<string, Point>,
): Operation => setNodePositions(positions)
