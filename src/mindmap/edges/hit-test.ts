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
import { computeLaneOffsets } from './layout-helpers'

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

  // The same edges that drawEdges lays out, so hits land where edges are drawn.
  const visibleEdges = map.edges.filter(
    ({ from, to, label }) =>
      nodeById.has(from.nodeId) &&
      nodeById.has(to.nodeId) &&
      !hiddenEdgeLabels?.has(label ?? ''),
  )
  const laneOffsets = computeLaneOffsets(visibleEdges, nodeById)

  return visibleEdges.findLast((edge) => {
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
    const laneOffset = laneOffsets.get(edge.id) ?? 0
    const path = isTimelineArc
      ? buildTimelineArc(anchors.from, anchors.to, laneOffset).path
      : edgeTypes[edge.type].getPath(anchors.from, anchors.to, laneOffset)
    return context.isPointInStroke(path, point.x, point.y)
  })
}
