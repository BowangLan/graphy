import type { Point, Size } from '../../geometry'
import { center, centerOn } from '../geometry'
import type { MindMapDocument, MindMapNode } from '../model'
import { groupByEntityType } from './shared'

/** Leaves room for edges and their labels, matching columns layout. */
const SIDE_GAP = 160
const ROW_GAP = 20
/** Extra vertical separation between entity type groups on the left and right. */
const GROUP_GAP = 44
/** Vertical gap between the focused node and bidirectional rows above/below. */
const BOTH_GAP = 96
const BOTH_COL_GAP = 28
const CORRIDOR_MARGIN = 24

export type FocusNeighborhood = {
  incoming: MindMapNode[]
  outgoing: MindMapNode[]
  both: MindMapNode[]
  others: MindMapNode[]
  /** Focused node plus all directly connected nodes. */
  focusIds: Set<string>
}

/** Splits every other node by how it connects to `focusId`. */
export function classifyNeighbors(
  document: MindMapDocument,
  focusId: string,
): FocusNeighborhood {
  const incomingIds = new Set<string>()
  const outgoingIds = new Set<string>()
  for (const edge of document.edges) {
    if (edge.to.nodeId === focusId && edge.from.nodeId !== focusId) {
      incomingIds.add(edge.from.nodeId)
    }
    if (edge.from.nodeId === focusId && edge.to.nodeId !== focusId) {
      outgoingIds.add(edge.to.nodeId)
    }
  }

  const incoming: MindMapNode[] = []
  const outgoing: MindMapNode[] = []
  const both: MindMapNode[] = []
  const others: MindMapNode[] = []
  const focusIds = new Set<string>([focusId])

  for (const node of document.nodes) {
    if (node.id === focusId) continue
    const isIn = incomingIds.has(node.id)
    const isOut = outgoingIds.has(node.id)
    if (isIn && isOut) {
      both.push(node)
      focusIds.add(node.id)
    } else if (isIn) {
      incoming.push(node)
      focusIds.add(node.id)
    } else if (isOut) {
      outgoing.push(node)
      focusIds.add(node.id)
    } else {
      others.push(node)
    }
  }

  return { incoming, outgoing, both, others, focusIds }
}

/**
 * Computes top-left positions for a focus layout centered on `focusNode` at
 * `(0, 0)`. Incoming nodes go on the left and outgoing on the right, each
 * grouped vertically by entity type. Bidirectional nodes go above and below.
 * Leaves out unrelated nodes.
 */
export function computeFocusPositions(
  document: MindMapDocument,
  focusNode: MindMapNode,
  sizeOf: (node: MindMapNode) => Size,
): Map<string, Point> {
  const positions = new Map<string, Point>()
  const place = (node: MindMapNode, point: Point) => {
    positions.set(node.id, point)
  }

  const focusSize = sizeOf(focusNode)
  place(focusNode, centerOn(focusSize, { x: 0, y: 0 }))

  const { incoming, outgoing, both } = classifyNeighbors(
    document,
    focusNode.id,
  )

  placeVerticalGroups(
    groupByEntityType(incoming, document.entityTypes),
    sizeOf,
    -focusSize.width / 2 - SIDE_GAP,
    'right',
    place,
  )
  placeVerticalGroups(
    groupByEntityType(outgoing, document.entityTypes),
    sizeOf,
    focusSize.width / 2 + SIDE_GAP,
    'left',
    place,
  )

  if (both.length) {
    const orderedBoth = groupByEntityType(both, document.entityTypes).flat()
    const topCount = Math.ceil(orderedBoth.length / 2)
    const maxRowWidth = focusSize.width + SIDE_GAP * 2 - CORRIDOR_MARGIN * 2
    placeHorizontalRows(
      orderedBoth.slice(0, topCount),
      sizeOf,
      maxRowWidth,
      -focusSize.height / 2 - BOTH_GAP,
      'up',
      place,
    )
    placeHorizontalRows(
      orderedBoth.slice(topCount),
      sizeOf,
      maxRowWidth,
      focusSize.height / 2 + BOTH_GAP,
      'down',
      place,
    )
  }

  return positions
}

/** The same layout, moved so that `focusNode` keeps its center where it is. */
export function computeAnchoredFocusPositions(
  document: MindMapDocument,
  focusNode: MindMapNode,
  sizeOf: (node: MindMapNode) => Size,
): Map<string, Point> {
  const anchor = center({ x: focusNode.x, y: focusNode.y, ...sizeOf(focusNode) })
  const positions = computeFocusPositions(document, focusNode, sizeOf)
  for (const [id, { x, y }] of positions) {
    positions.set(id, { x: x + anchor.x, y: y + anchor.y })
  }
  return positions
}

function placeVerticalGroups(
  groups: readonly (readonly MindMapNode[])[],
  sizeOf: (node: MindMapNode) => Size,
  edgeX: number,
  align: 'left' | 'right',
  place: (node: MindMapNode, point: Point) => void,
) {
  if (!groups.length) return
  let totalHeight = (groups.length - 1) * GROUP_GAP
  for (const group of groups) {
    totalHeight += (group.length - 1) * ROW_GAP
    for (const node of group) totalHeight += sizeOf(node).height
  }

  let y = -totalHeight / 2
  groups.forEach((group, groupIndex) => {
    group.forEach((node, index) => {
      const size = sizeOf(node)
      const x = align === 'right' ? edgeX - size.width : edgeX
      place(node, { x, y })
      y += size.height
      if (index < group.length - 1) y += ROW_GAP
    })
    if (groupIndex < groups.length - 1) y += GROUP_GAP
  })
}

function placeHorizontalRows(
  nodes: readonly MindMapNode[],
  sizeOf: (node: MindMapNode) => Size,
  maxRowWidth: number,
  startEdgeY: number,
  direction: 'up' | 'down',
  place: (node: MindMapNode, point: Point) => void,
) {
  if (!nodes.length) return
  const rows: MindMapNode[][] = []
  let currentRow: MindMapNode[] = []
  let currentWidth = 0

  for (const node of nodes) {
    const { width } = sizeOf(node)
    const nextWidth = currentRow.length
      ? currentWidth + BOTH_COL_GAP + width
      : width
    if (currentRow.length && nextWidth > maxRowWidth) {
      rows.push(currentRow)
      currentRow = [node]
      currentWidth = width
    } else {
      currentRow.push(node)
      currentWidth = nextWidth
    }
  }
  if (currentRow.length) rows.push(currentRow)

  let edgeY = startEdgeY
  for (const row of rows) {
    const sizes = row.map(sizeOf)
    const rowWidth = sizes.reduce(
      (total, { width }) => total + width + BOTH_COL_GAP,
      -BOTH_COL_GAP,
    )
    const rowHeight = Math.max(...sizes.map(({ height }) => height))
    let x = -rowWidth / 2
    row.forEach((node, index) => {
      const size = sizes[index]
      const y = direction === 'up' ? edgeY - size.height : edgeY
      place(node, { x, y })
      x += size.width + BOTH_COL_GAP
    })
    edgeY +=
      direction === 'up' ? -(rowHeight + ROW_GAP) : rowHeight + ROW_GAP
  }
}
