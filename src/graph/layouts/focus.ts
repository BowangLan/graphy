import type { Point, Rect, Size } from '../../geometry'
import { boundsOf, center, centerOn, intersects } from '../geometry'
import type { EntityTypeConfig, MindMapDocument, MindMapNode } from '../model'

/** Leaves room for edges and their labels, matching columns layout. */
const SIDE_GAP = 160
const ROW_GAP = 20
/** Extra vertical separation between entity type groups on the left and right. */
const GROUP_GAP = 44
/** Vertical gap between the focused node and bidirectional rows above/below. */
const BOTH_GAP = 96
const BOTH_COL_GAP = 28
const CORRIDOR_MARGIN = 24
/** Clearance around the focus cluster before scattered nodes begin. */
const SCATTER_RING_PADDING = 140
const SCATTER_GAP: Size = { width: 48, height: 36 }
const SCATTER_STEP = 24
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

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

/** Groups in the order the map lists its entity types, then any others. */
function groupByEntityType(
  nodes: readonly MindMapNode[],
  entityTypes: readonly EntityTypeConfig[] = [],
) {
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
 * Computes top-left positions for a focus layout centered on `focusNode` at
 * `(0, 0)`. Incoming nodes go on the left and outgoing on the right, each
 * grouped vertically by entity type. Bidirectional nodes go above and below.
 * When `scatterOthers` is true, unrelated nodes are scattered outside the
 * focus cluster.
 */
export function computeFocusPositions(
  document: MindMapDocument,
  focusNode: MindMapNode,
  sizeOf: (node: MindMapNode) => Size,
  { scatterOthers = true }: { scatterOthers?: boolean } = {},
): Map<string, Point> {
  const positions = new Map<string, Point>()
  const clusterRects: Rect[] = []
  const place = (node: MindMapNode, point: Point) => {
    const size = sizeOf(node)
    positions.set(node.id, point)
    clusterRects.push({ ...point, ...size })
  }

  const focusSize = sizeOf(focusNode)
  place(focusNode, centerOn(focusSize, { x: 0, y: 0 }))

  const { incoming, outgoing, both, others } = classifyNeighbors(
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

  if (scatterOthers && others.length) {
    scatterAround(others, sizeOf, boundsOf(clusterRects), positions)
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

function scatterAround(
  nodes: readonly MindMapNode[],
  sizeOf: (node: MindMapNode) => Size,
  clusterBounds: Rect,
  positions: Map<string, Point>,
) {
  const origin = center(clusterBounds)
  const keepOut: Rect = {
    x: clusterBounds.x - SCATTER_RING_PADDING,
    y: clusterBounds.y - SCATTER_RING_PADDING,
    width: clusterBounds.width + SCATTER_RING_PADDING * 2,
    height: clusterBounds.height + SCATTER_RING_PADDING * 2,
  }
  const placed: Rect[] = []

  nodes.forEach((node, index) => {
    const size = sizeOf(node)
    const angle = index * GOLDEN_ANGLE
    const dx = Math.cos(angle)
    const dy = Math.sin(angle)
    const rx =
      Math.abs(dx) > 1e-6
        ? (keepOut.width / 2 + size.width / 2) / Math.abs(dx)
        : Infinity
    const ry =
      Math.abs(dy) > 1e-6
        ? (keepOut.height / 2 + size.height / 2) / Math.abs(dy)
        : Infinity
    let radius = Math.min(rx, ry) + 8 + ((index * 37) % 5) * 18

    for (;;) {
      const corner = centerOn(size, {
        x: origin.x + dx * radius,
        y: origin.y + dy * radius,
      })
      const rect: Rect = { ...corner, ...size }
      if (
        !intersects(rect, keepOut) &&
        !placed.some((other) => isTooClose(rect, other))
      ) {
        placed.push(rect)
        positions.set(node.id, corner)
        return
      }
      radius += SCATTER_STEP
    }
  })
}

const isTooClose = (a: Rect, b: Rect) =>
  a.x < b.x + b.width + SCATTER_GAP.width &&
  b.x < a.x + a.width + SCATTER_GAP.width &&
  a.y < b.y + b.height + SCATTER_GAP.height &&
  b.y < a.y + a.height + SCATTER_GAP.height
