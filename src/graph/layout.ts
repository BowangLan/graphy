import type { Point, Rect } from '../geometry'
import { contains, getAnchor, type Anchor } from './geometry'
import type { EdgeEnd, MindMapDocument, MindMapNode } from './model'
import { getNodeSpec } from './node-types'

/** A node's rendered height, or undefined if it hasn't been rendered. */
export type HeightOf = (nodeId: string) => number | undefined

export function getNodeRect(node: MindMapNode, heightOf: HeightOf): Rect {
  const { size } = getNodeSpec(node.type)
  return {
    x: node.x,
    y: node.y,
    width: size.width,
    height: heightOf(node.id) ?? size.height,
  }
}

export function getEndAnchor(
  { nodes }: MindMapDocument,
  { nodeId, portId }: EdgeEnd,
  heightOf: HeightOf,
): Anchor | null {
  const node = nodes.find(({ id }) => id === nodeId)
  const port =
    node && getNodeSpec(node.type).ports.find(({ id }) => id === portId)
  return port ? getAnchor(getNodeRect(node, heightOf), port) : null
}

/** The topmost node at a point. */
export function findNodeAt(
  { nodes }: MindMapDocument,
  point: Point,
  heightOf: HeightOf,
) {
  // Later nodes are drawn on top.
  return nodes.findLast((node) => contains(getNodeRect(node, heightOf), point))
}
