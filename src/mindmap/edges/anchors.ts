import type { Point, Rect } from '../../geometry'
import { getAnchor, type Anchor } from '../../graph/geometry'
import type { HeightOf } from '../../graph/layout'
import type { EdgeEnd, MindMapEdge, MindMapNode } from '../../graph/model'
import { getNodeSpec } from '../../graph/node-types'

/** A node's rendered width, or undefined to use its spec default. */
export type WidthOf = (nodeId: string) => number | undefined

/** Optional per-edge Y override for Patchbay Backlink Anchors on unfolded/sheet rows. */
export type RowAnchorY = (nodeId: string, edgeId: string) => number | undefined

export type AnchorResolveOptions = {
  heightOf: HeightOf
  widthOf?: WidthOf
  rowAnchorY?: RowAnchorY
  compareBottomPortNodeIds?: ReadonlySet<string> | null
}

/** Computes a node's world rect, honouring optional dynamic width overrides. */
export function resolveNodeRect(
  node: MindMapNode,
  heightOf: HeightOf,
  widthOf?: WidthOf,
): Rect {
  const { size } = getNodeSpec(node.type)
  return {
    x: node.x,
    y: node.y,
    width: widthOf?.(node.id) ?? size.width,
    height: heightOf(node.id) ?? size.height,
  }
}

/** Resolves a single port anchor using an indexed node map and optional width override. */
export function resolveEndAnchor(
  nodeById: ReadonlyMap<string, MindMapNode>,
  { nodeId, portId }: EdgeEnd,
  heightOf: HeightOf,
  widthOf?: WidthOf,
): Anchor | null {
  const node = nodeById.get(nodeId)
  if (!node) return null
  const port = getNodeSpec(node.type).ports.find(({ id }) => id === portId)
  if (!port) return null
  return getAnchor(resolveNodeRect(node, heightOf, widthOf), port)
}

function bottomCenterAnchor(rect: Rect): Anchor {
  return {
    point: { x: rect.x + rect.width * 0.5, y: rect.y + rect.height },
    direction: { x: 0, y: 1 },
    rect,
  }
}

function topCenterAnchor(rect: Rect): Anchor {
  return {
    point: { x: rect.x + rect.width * 0.5, y: rect.y },
    direction: { x: 0, y: -1 },
    rect,
  }
}

/**
 * Resolves both endpoints of an edge, applying Compare Dock top-to-bottom
 * anchors and Patchbay Backlink row Y overrides when provided.
 */
export function resolveEdgeAnchors(
  nodeById: ReadonlyMap<string, MindMapNode>,
  edge: MindMapEdge,
  {
    heightOf,
    widthOf,
    rowAnchorY,
    compareBottomPortNodeIds,
  }: AnchorResolveOptions,
): { from: Anchor; to: Anchor } | null {
  let from = resolveEndAnchor(nodeById, edge.from, heightOf, widthOf)
  let to = resolveEndAnchor(nodeById, edge.to, heightOf, widthOf)
  if (!from || !to) return null

  if (compareBottomPortNodeIds && compareBottomPortNodeIds.size > 0) {
    const fromTop = compareBottomPortNodeIds.has(edge.from.nodeId)
    const toTop = compareBottomPortNodeIds.has(edge.to.nodeId)
    if (fromTop !== toTop && from.rect && to.rect) {
      if (fromTop) {
        from = bottomCenterAnchor(from.rect)
        to = topCenterAnchor(to.rect)
      } else {
        from = topCenterAnchor(from.rect)
        to = bottomCenterAnchor(to.rect)
      }
    }
  }

  if (rowAnchorY) {
    const fromY = rowAnchorY(edge.from.nodeId, edge.id)
    if (fromY !== undefined) {
      from = { ...from, point: { x: from.point.x, y: fromY } }
    }
    const toY = rowAnchorY(edge.to.nodeId, edge.id)
    if (toY !== undefined) {
      to = { ...to, point: { x: to.point.x, y: toY } }
    }
  }

  return { from, to }
}

export type TimelineArcGeometry = {
  path: Path2D
  midpoint: Point
  from: Anchor
  to: Anchor
}

/**
 * Builds a crisp upper arc connecting the top centers of two timeline nodes,
 * soaring proportionally higher for longer citation spans.
 */
export function buildTimelineArc(
  fromAnchor: Anchor,
  toAnchor: Anchor,
  laneOffset = 0,
): TimelineArcGeometry {
  const fromRect = fromAnchor.rect
  const toRect = toAnchor.rect
  const fromPoint: Point = fromRect
    ? { x: fromRect.x + fromRect.width * 0.5, y: fromRect.y }
    : fromAnchor.point
  const toPoint: Point = toRect
    ? { x: toRect.x + toRect.width * 0.5, y: toRect.y }
    : toAnchor.point

  const dx = Math.abs(toPoint.x - fromPoint.x)
  const apexLift =
    Math.max(24, Math.min(dx * 0.16, 120)) + Math.abs(laneOffset)
  const minY = Math.min(fromPoint.y, toPoint.y)
  const cp: Point = {
    x: (fromPoint.x + toPoint.x) / 2,
    y: 2 * (minY - apexLift) - (fromPoint.y + toPoint.y) / 2,
  }

  const path = new Path2D()
  path.moveTo(fromPoint.x, fromPoint.y)
  path.quadraticCurveTo(cp.x, cp.y, toPoint.x, toPoint.y)

  const midpoint: Point = {
    x: (fromPoint.x + 2 * cp.x + toPoint.x) / 4,
    y: (fromPoint.y + 2 * cp.y + toPoint.y) / 4,
  }

  const fromTangentX = cp.x - fromPoint.x
  const fromTangentY = cp.y - fromPoint.y
  const fromLen = Math.hypot(fromTangentX, fromTangentY) || 1
  const toTangentX = cp.x - toPoint.x
  const toTangentY = cp.y - toPoint.y
  const toLen = Math.hypot(toTangentX, toTangentY) || 1

  return {
    path,
    midpoint,
    from: {
      point: fromPoint,
      direction: { x: fromTangentX / fromLen, y: fromTangentY / fromLen },
      rect: fromRect,
    },
    to: {
      point: toPoint,
      direction: { x: toTangentX / toLen, y: toTangentY / toLen },
      rect: toRect,
    },
  }
}
