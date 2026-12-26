import type { Point } from '../geometry'
import type { MindMapDocument, MindMapNode, NodeType } from './model'

export type Positions = ReadonlyMap<string, Point>

/** The last placed copy of each node, so an unchanged placement keeps its identity. */
const placedCopies = new WeakMap<MindMapNode, MindMapNode>()

/** The node as shown at `point`. Returns the node itself when it's already there. */
export function placeNode(
  node: MindMapNode,
  point: Point | undefined,
): MindMapNode {
  if (!point || (point.x === node.x && point.y === node.y)) return node
  const previous = placedCopies.get(node)
  if (previous?.x === point.x && previous.y === point.y) return previous
  const placed = { ...node, x: point.x, y: point.y }
  placedCopies.set(node, placed)
  return placed
}

/**
 * Overlays layout positions on nodes without changing them. Later layers win,
 * and nodes that no layer places stay where they are.
 */
export function placeNodes(
  nodes: readonly MindMapNode[],
  ...layers: (Positions | null | undefined)[]
): readonly MindMapNode[] {
  const active = layers.filter((layer) => layer?.size)
  if (!active.length) return nodes
  return nodes.map((node) =>
    placeNode(node, active.findLast((layer) => layer!.has(node.id))?.get(node.id)),
  )
}

/**
 * Where to show a node its layout has no slot for: as far from a placed
 * neighbor as in the map itself, or where it is when it has none.
 */
export function placeBesideNeighbor(
  document: MindMapDocument,
  node: MindMapNode,
  positions: Positions,
): Point {
  for (const { from, to } of document.edges) {
    const otherId =
      from.nodeId === node.id
        ? to.nodeId
        : to.nodeId === node.id
          ? from.nodeId
          : null
    const shown = otherId ? positions.get(otherId) : undefined
    const other =
      shown && document.nodes.find((candidate) => candidate.id === otherId)
    if (shown && other) {
      return { x: shown.x + node.x - other.x, y: shown.y + node.y - other.y }
    }
  }
  return { x: node.x, y: node.y }
}

export type Scope = {
  hiddenTypes: ReadonlySet<NodeType>
  hiddenEdgeLabels: ReadonlySet<string>
  /** Drops nodes left without an edge once `hiddenEdgeLabels` are gone. */
  hideUnconnected: boolean
  /** Nodes that stay whatever the filters say. */
  revealedIds: ReadonlySet<string>
}

/**
 * The part of the document that filters leave visible. Layouts take this
 * rather than the whole document, so what they count is what they show.
 */
export function scopeDocument(
  document: MindMapDocument,
  { hiddenTypes, hiddenEdgeLabels, hideUnconnected, revealedIds }: Scope,
): MindMapDocument {
  if (!hiddenTypes.size && !hiddenEdgeLabels.size) return document

  const labelled = document.edges.filter(
    ({ label }) => !hiddenEdgeLabels.has(label ?? ''),
  )
  const connected =
    hideUnconnected && hiddenEdgeLabels.size
      ? new Set(labelled.flatMap(({ from, to }) => [from.nodeId, to.nodeId]))
      : null
  const nodes = document.nodes.filter(
    ({ id, type }) =>
      revealedIds.has(id) ||
      (!hiddenTypes.has(type) && (!connected || connected.has(id))),
  )
  const ids = new Set(nodes.map(({ id }) => id))
  return {
    ...document,
    nodes,
    edges: labelled.filter(
      ({ from, to }) => ids.has(from.nodeId) && ids.has(to.nodeId),
    ),
  }
}
