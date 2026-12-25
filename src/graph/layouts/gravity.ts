import type { Point, Rect, Size } from '../../geometry'
import { boundsOf } from '../geometry'
import type { MindMapDocument, MindMapNode } from '../model'
import {
  formatAggValue,
  getEntityProperty,
  parsePropertyNumber,
} from '../queries/properties'
import {
  getMultiHopNeighborhood,
  type TraversalDirection,
} from '../queries/traversal'
import { scatterAround } from './shared'

const COL_GAP = 28
const ROW_GAP = 20
const RING_GAP = 96
const RING_PAD = 24
const FRAME_PAD = 36

export type GravityGeometry = {
  frameRect: Rect
  ringRects: { hop: number; label: string; rect: Rect }[]
  headerText: string
  activeNodeIds: Set<string>
  rollupText?: string
}

function layoutGrid(
  nodes: readonly MindMapNode[],
  sizeOf: (node: MindMapNode) => Size,
  centerX: number,
  centerY: number,
  positions: Map<string, Point>,
): Rect[] {
  if (nodes.length === 0) return []
  const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length)))
  const rows: MindMapNode[][] = []
  for (let i = 0; i < nodes.length; i += cols) {
    rows.push(nodes.slice(i, i + cols))
  }

  const rowHeights = rows.map((row) =>
    Math.max(...row.map((n) => sizeOf(n).height)),
  )
  const totalHeight =
    rowHeights.reduce((sum, h) => sum + h, 0) +
    Math.max(0, rows.length - 1) * ROW_GAP

  const placed: Rect[] = []
  let y = centerY - totalHeight / 2

  rows.forEach((row, rIdx) => {
    const sizes = row.map(sizeOf)
    const rowWidth =
      sizes.reduce((sum, s) => sum + s.width, 0) +
      Math.max(0, row.length - 1) * COL_GAP
    let x = centerX - rowWidth / 2
    row.forEach((node, cIdx) => {
      const size = sizes[cIdx]
      positions.set(node.id, { x, y })
      placed.push({ x, y, ...size })
      x += size.width + COL_GAP
    })
    y += rowHeights[rIdx] + ROW_GAP
  })

  return placed
}

function layoutColumnStack(
  nodes: readonly MindMapNode[],
  sizeOf: (node: MindMapNode) => Size,
  edgeX: number,
  align: 'left' | 'right',
  centerY: number,
  positions: Map<string, Point>,
): Rect[] {
  if (nodes.length === 0) return []
  const totalHeight =
    nodes.reduce((sum, n) => sum + sizeOf(n).height, 0) +
    Math.max(0, nodes.length - 1) * ROW_GAP
  let y = centerY - totalHeight / 2
  const placed: Rect[] = []

  for (const node of nodes) {
    const size = sizeOf(node)
    const x = align === 'right' ? edgeX - size.width : edgeX
    positions.set(node.id, { x, y })
    placed.push({ x, y, ...size })
    y += size.height + ROW_GAP
  }
  return placed
}

function computeCurrencyRollup(nodes: readonly MindMapNode[]): string | undefined {
  let sum = 0
  let count = 0
  let sampleRaw: string | undefined
  for (const node of nodes) {
    const raw = getEntityProperty(node, 'arr')
    if (!raw) continue
    const parsed = parsePropertyNumber(raw)
    if (parsed === null) continue
    if (sampleRaw === undefined) sampleRaw = raw
    sum += parsed
    count += 1
  }
  return count > 0 ? formatAggValue(sum, sampleRaw) : undefined
}

/**
 * Pulls matching + pinned nodes into a centered Gravity Frame with hop rings
 * (`0..hopDepth`) and scatters non-matching nodes outside the frame.
 */
export function computeGravityLayout(
  doc: MindMapDocument,
  config: {
    matchIds: ReadonlySet<string>
    hopDepth: 0 | 1 | 2 | 3
    direction: TraversalDirection
    pinnedIds?: ReadonlySet<string>
    excludedIds?: ReadonlySet<string>
    queryLabel?: string
  },
  sizeOf: (node: MindMapNode) => Size,
): { positions: Map<string, Point>; geometry: GravityGeometry } {
  const positions = new Map<string, Point>()
  const nodeById = new Map(doc.nodes.map((n) => [n.id, n]))
  const excluded = config.excludedIds ?? new Set<string>()

  const seedIds = new Set<string>()
  for (const id of config.matchIds) {
    if (nodeById.has(id) && !excluded.has(id)) seedIds.add(id)
  }
  if (config.pinnedIds) {
    for (const id of config.pinnedIds) {
      if (nodeById.has(id) && !excluded.has(id)) seedIds.add(id)
    }
  }

  const neighborhood = getMultiHopNeighborhood(
    doc,
    seedIds,
    config.hopDepth,
    config.direction,
  )

  const activeNodeIds = new Set<string>()
  const nodesByHop = new Map<number, MindMapNode[]>()

  for (const [id, hop] of neighborhood.hopByNodeId) {
    if (excluded.has(id)) continue
    const node = nodeById.get(id)
    if (!node) continue
    activeNodeIds.add(id)
    let list = nodesByHop.get(hop)
    if (!list) {
      list = []
      nodesByHop.set(hop, list)
    }
    list.push(node)
  }

  const seedNodes = nodesByHop.get(0) ?? []
  const placedAll: Rect[] = []
  const ringRects: { hop: number; label: string; rect: Rect }[] = []

  // Hop 0: center grid
  const hop0Rects = layoutGrid(seedNodes, sizeOf, 0, 0, positions)
  placedAll.push(...hop0Rects)

  let currentBounds: Rect = hop0Rects.length
    ? boundsOf(hop0Rects)
    : { x: -120, y: -60, width: 240, height: 120 }

  if (hop0Rects.length > 0) {
    ringRects.push({
      hop: 0,
      label: 'Matches',
      rect: {
        x: currentBounds.x - RING_PAD,
        y: currentBounds.y - RING_PAD,
        width: currentBounds.width + RING_PAD * 2,
        height: currentBounds.height + RING_PAD * 2,
      },
    })
  }

  // Subsequent hops placed cleanly flanking left/right outside the inner ring.
  for (let hop = 1; hop <= config.hopDepth; hop += 1) {
    const hopNodes = nodesByHop.get(hop) ?? []
    if (hopNodes.length === 0) continue

    const leftX = currentBounds.x - RING_GAP
    const rightX = currentBounds.x + currentBounds.width + RING_GAP
    const hopPlaced: Rect[] = []

    if (config.direction === 'in') {
      hopPlaced.push(
        ...layoutColumnStack(hopNodes, sizeOf, leftX, 'right', 0, positions),
      )
    } else if (config.direction === 'out') {
      hopPlaced.push(
        ...layoutColumnStack(hopNodes, sizeOf, rightX, 'left', 0, positions),
      )
    } else {
      const half = Math.ceil(hopNodes.length / 2)
      hopPlaced.push(
        ...layoutColumnStack(
          hopNodes.slice(0, half),
          sizeOf,
          leftX,
          'right',
          0,
          positions,
        ),
      )
      hopPlaced.push(
        ...layoutColumnStack(
          hopNodes.slice(half),
          sizeOf,
          rightX,
          'left',
          0,
          positions,
        ),
      )
    }

    placedAll.push(...hopPlaced)
    currentBounds = boundsOf(placedAll)
    ringRects.push({
      hop,
      label: `${hop} Hop${hop > 1 ? 's' : ''}`,
      rect: {
        x: currentBounds.x - RING_PAD,
        y: currentBounds.y - RING_PAD,
        width: currentBounds.width + RING_PAD * 2,
        height: currentBounds.height + RING_PAD * 2,
      },
    })
  }

  const innerBounds = placedAll.length
    ? boundsOf(placedAll)
    : { x: -160, y: -80, width: 320, height: 160 }

  const frameRect: Rect = {
    x: innerBounds.x - FRAME_PAD,
    y: innerBounds.y - FRAME_PAD - 24,
    width: innerBounds.width + FRAME_PAD * 2,
    height: innerBounds.height + FRAME_PAD * 2 + 24,
  }

  const others = doc.nodes.filter((n) => !activeNodeIds.has(n.id))
  if (others.length > 0) {
    scatterAround(others, sizeOf, frameRect, positions)
  }

  const rollupText = computeCurrencyRollup(seedNodes)
  const prefix = config.queryLabel ? `${config.queryLabel} · ` : ''
  const hopSuffix =
    config.hopDepth > 0
      ? ` · +${config.hopDepth} hop${config.hopDepth > 1 ? 's' : ''}`
      : ''
  const headerText = `${prefix}${seedNodes.length} match${seedNodes.length === 1 ? '' : 'es'}${hopSuffix}`

  return {
    positions,
    geometry: {
      frameRect,
      ringRects,
      headerText,
      activeNodeIds,
      ...(rollupText ? { rollupText } : {}),
    },
  }
}
