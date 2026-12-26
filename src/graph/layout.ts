import type { Point, Rect } from '../geometry'
import { contains, getAnchor, type Anchor } from './geometry'
import type { EdgeEnd, MindMapDocument, MindMapNode } from './model'
import { getNodeSpec } from './node-types'

/** A node's rendered height, or undefined if it hasn't been rendered. */
export type HeightOf = (nodeId: string) => number | undefined

/** A node's rendered width, or undefined if it uses its spec default. */
export type WidthOf = (nodeId: string) => number | undefined

/** Custom Y offset (relative to a node's top) for an edge endpoint, e.g. an unfolded row. */
export type RowAnchorY = (nodeId: string, edgeId: string) => number | undefined

export function getNodeRect(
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

export function getEndAnchor(
  { nodes }: MindMapDocument,
  { nodeId, portId }: EdgeEnd,
  heightOf: HeightOf,
  options?: { widthOf?: WidthOf; edgeId?: string; rowAnchorY?: RowAnchorY },
): Anchor | null {
  const node = nodes.find(({ id }) => id === nodeId)
  const port =
    node && getNodeSpec(node.type).ports.find(({ id }) => id === portId)
  if (!node || !port) return null
  const rect = getNodeRect(node, heightOf, options?.widthOf)
  const anchor = getAnchor(rect, port)
  if (options?.edgeId && options?.rowAnchorY) {
    const offsetY = options.rowAnchorY(nodeId, options.edgeId)
    if (offsetY !== undefined) {
      return {
        ...anchor,
        point: {
          x: anchor.point.x,
          y: rect.y + offsetY,
        },
      }
    }
  }
  return anchor
}

/** The topmost node at a point. */
export function findNodeAt(
  nodes: readonly MindMapNode[],
  point: Point,
  heightOf: HeightOf,
  widthOf?: WidthOf,
) {
  // Later nodes are drawn on top.
  return nodes.findLast((node) =>
    contains(getNodeRect(node, heightOf, widthOf), point),
  )
}
