import type { Point } from '../../geometry'
import type { HeightOf } from '../../graph/layout'
import type { MindMapDocument } from '../../graph/model'
import {
  buildTimelineArc,
  resolveEdgeAnchors,
  type RowAnchorY,
  type WidthOf,
} from './anchors'
import { edgeTypes } from './edge-types'

/** Screen pixels, so edges are as easy to hit at any zoom. */
const EDGE_HIT_WIDTH = 12

let cachedContext: CanvasRenderingContext2D | null = null

function getHitContext(): CanvasRenderingContext2D {
  if (!cachedContext) {
    cachedContext = document.createElement('canvas').getContext('2d')!
  }
  return cachedContext
}

export type FindEdgeOptions = {
  hiddenEdgeLabels?: ReadonlySet<string>
  widthOf?: WidthOf
  rowAnchorY?: RowAnchorY
  compareBottomPortNodeIds?: ReadonlySet<string> | null
  timelineArcNodeIds?: ReadonlySet<string> | null
}

/** The topmost visible edge at a world point. */
export function findEdgeAt(
  map: MindMapDocument,
  point: Point,
  zoom: number,
  heightOf: HeightOf,
  options?: FindEdgeOptions,
) {
  const context = getHitContext()
  context.lineWidth = EDGE_HIT_WIDTH / zoom
  const hiddenEdgeLabels = options?.hiddenEdgeLabels
  const timelineArcNodeIds = options?.timelineArcNodeIds
  const nodeById = new Map(map.nodes.map((node) => [node.id, node]))

  return map.edges.findLast((edge) => {
    if (
      hiddenEdgeLabels &&
      hiddenEdgeLabels.size > 0 &&
      hiddenEdgeLabels.has(edge.label ?? '')
    ) {
      return false
    }
    const anchors = resolveEdgeAnchors(nodeById, edge, {
      heightOf,
      widthOf: options?.widthOf,
      rowAnchorY: options?.rowAnchorY,
      compareBottomPortNodeIds: options?.compareBottomPortNodeIds,
    })
    if (!anchors) return false

    const isTimelineArc =
      Boolean(timelineArcNodeIds?.has(edge.from.nodeId)) &&
      Boolean(timelineArcNodeIds?.has(edge.to.nodeId))
    const path = isTimelineArc
      ? buildTimelineArc(anchors.from, anchors.to).path
      : edgeTypes[edge.type].getPath(anchors.from, anchors.to)
    return context.isPointInStroke(path, point.x, point.y)
  })
}
