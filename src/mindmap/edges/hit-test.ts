import type { Point } from '../../geometry'
import { getEndAnchor, type HeightOf } from '../../graph/layout'
import type { MindMapDocument } from '../../graph/model'
import { edgeTypes } from './edge-types'

/** Screen pixels, so edges are as easy to hit at any zoom. */
const EDGE_HIT_WIDTH = 12

const context = document.createElement('canvas').getContext('2d')!

/** The topmost edge at a world point. */
export function findEdgeAt(
  map: MindMapDocument,
  point: Point,
  zoom: number,
  heightOf: HeightOf,
) {
  context.lineWidth = EDGE_HIT_WIDTH / zoom
  return map.edges.findLast((edge) => {
    const from = getEndAnchor(map, edge.from, heightOf)
    const to = getEndAnchor(map, edge.to, heightOf)
    if (!from || !to) return false
    const path = edgeTypes[edge.type].getPath(from, to)
    return context.isPointInStroke(path, point.x, point.y)
  })
}
