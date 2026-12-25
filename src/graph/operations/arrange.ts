import { Effect } from 'effect'
import type { Point } from '../../geometry'
import { boundsOf, center } from '../geometry'
import { getNodeRect, type HeightOf } from '../layout'
import { layouts, type LayoutType } from '../layouts'
import { isEntityNode, type MindMapDocument, type MindMapNode } from '../model'
import { getNodeSpec } from '../node-types'
import { GraphEnvironment, updateNodes, type Operation } from '../operation'
import { getSelectedNodeIds, type GraphState } from '../state'

/** Smaller moves are rounding errors from arranging the same map again. */
const MIN_MOVE = 0.01

/** Groups in the order the map lists its types, then any others, like text. */
function groupByType({ nodes, entityTypes = [] }: MindMapDocument) {
  const groups = new Map<string, MindMapNode[]>(
    entityTypes.map(({ type }) => [type, []]),
  )
  for (const node of nodes) {
    const group = groups.get(node.type)
    if (group) group.push(node)
    else groups.set(node.type, [node])
  }
  return [...groups.values()].filter((group) => group.length > 0)
}

/**
 * Selected entities are expanded for now, so this uses their usual height.
 * Otherwise they'd leave a hole in the layout once they collapse.
 */
function getRestingRect(
  node: MindMapNode,
  { selection }: GraphState,
  heightOf: HeightOf,
) {
  const isExpanded =
    isEntityNode(node) && getSelectedNodeIds(selection).includes(node.id)
  return getNodeRect(
    node,
    isExpanded ? () => getNodeSpec(node.type).size.height : heightOf,
  )
}

/** Arranges every node, keeping the map centered where it was. */
export const arrange = (type: LayoutType): Operation =>
  Effect.fnUntraced(function* (state) {
    const { document } = state
    if (!document.nodes.length) return state
    const { heightOf } = yield* GraphEnvironment

    const groups = groupByType(document)
    const rects = groups.map((group) =>
      group.map((node) => getRestingRect(node, state, heightOf)),
    )
    const points = layouts[type](rects)
    const placed = rects.flatMap((group, i) =>
      group.map((rect, j) => ({ ...rect, ...points[i][j] })),
    )
    const from = center(boundsOf(placed))
    const to = center(boundsOf(rects.flat()))

    const moves = new Map<string, Point>()
    groups.flat().forEach((node, index) => {
      const x = placed[index].x + to.x - from.x
      const y = placed[index].y + to.y - from.y
      if (Math.hypot(x - node.x, y - node.y) >= MIN_MOVE) {
        moves.set(node.id, { x, y })
      }
    })
    if (!moves.size) return state
    return updateNodes(state, new Set(moves.keys()), (node) => ({
      ...node,
      ...moves.get(node.id),
    }))
  })
