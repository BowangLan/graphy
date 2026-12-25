import { Effect } from 'effect'
import type { Point } from '../../geometry'
import { boundsOf, center } from '../geometry'
import { getNodeRect } from '../layout'
import { layouts, type LayoutType } from '../layouts'
import { groupByEntityType } from '../layouts/shared'
import { GraphEnvironment, type Operation } from '../operation'
import { applyNodePositions } from './positions'

/** Arranges every node, keeping the map centered where it was. */
export const arrange = (type: LayoutType): Operation =>
  Effect.fnUntraced(function* (state) {
    const { document } = state
    if (!document.nodes.length) return state
    const { heightOf } = yield* GraphEnvironment

    const groups = groupByEntityType(document.nodes, document.entityTypes)
    const rects = groups.map((group) =>
      group.map((node) => getNodeRect(node, heightOf)),
    )
    const points = layouts[type](rects)
    const placed = rects.flatMap((group, i) =>
      group.map((rect, j) => ({ ...rect, ...points[i][j] })),
    )
    const from = center(boundsOf(placed))
    const to = center(boundsOf(rects.flat()))

    const targets = new Map<string, Point>()
    groups.flat().forEach((node, index) => {
      targets.set(node.id, {
        x: placed[index].x + to.x - from.x,
        y: placed[index].y + to.y - from.y,
      })
    })
    return applyNodePositions(state, targets)
  })
