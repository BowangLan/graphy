import type { Point, Rect, Size } from '../../geometry'
import { boundsOf } from '../geometry'
import { isEntityNode, type MindMapDocument, type MindMapNode } from '../model'
import { findSharedNeighbors } from '../queries/paths'
import { getEntityProperty, getNodeDisplayLabel } from '../queries/properties'
import { scatterAround } from './shared'

const COMPARE_GAP = 64
const SECTION_GAP_Y = 96
const ZONE_GAP_X = 72
const NODE_GAP_Y = 18
const NODE_GAP_X = 24
const ZONE_PAD = 22

export type CompareGeometry = {
  compareIds: string[]
  topRowRect: Rect
  sharedRect: Rect | null
  uniqueRects: { seedId: string; label: string; rect: Rect }[]
  compareKeys: { key: string; allSame: boolean }[]
  activeIds: Set<string>
}

function stackColumn(
  nodes: readonly MindMapNode[],
  sizeOf: (node: MindMapNode) => Size,
  x: number,
  startY: number,
  positions: Map<string, Point>,
): Rect | null {
  if (nodes.length === 0) return null
  const rects: Rect[] = []
  let y = startY
  for (const node of nodes) {
    const size = sizeOf(node)
    positions.set(node.id, { x, y })
    rects.push({ x, y, ...size })
    y += size.height + NODE_GAP_Y
  }
  const b = boundsOf(rects)
  return {
    x: b.x - ZONE_PAD,
    y: b.y - ZONE_PAD - 20,
    width: b.width + ZONE_PAD * 2,
    height: b.height + ZONE_PAD * 2 + 20,
  }
}

/**
 * Spatial Venn comparison layout: compared nodes sit in a top comparison row,
 * shared neighbors gather in a central bridge zone below, and each seed's
 * unique neighbors align in dedicated flanking columns.
 */
export function computeCompareLayout(
  doc: MindMapDocument,
  compareIds: readonly string[],
  depth: 1 | 2,
  sizeOf: (node: MindMapNode) => Size,
): { positions: Map<string, Point>; geometry: CompareGeometry } {
  const positions = new Map<string, Point>()
  const nodeById = new Map(doc.nodes.map((node) => [node.id, node]))
  const validCompareIds = [
    ...new Set(compareIds.filter((id) => nodeById.has(id))),
  ]
  const compareNodes = validCompareIds.map((id) => nodeById.get(id)!)

  // Diff property keys across compared entities.
  const keyOrder: string[] = []
  const seenKeys = new Set<string>()
  for (const node of compareNodes) {
    if (!isEntityNode(node)) continue
    for (const prop of node.data.properties) {
      if (!seenKeys.has(prop.key)) {
        seenKeys.add(prop.key)
        keyOrder.push(prop.key)
      }
    }
  }
  const compareKeys = keyOrder.map((key) => {
    const values = compareNodes.map(
      (node) => getEntityProperty(node, key) ?? '',
    )
    const allSame =
      values.length > 0 && values.every((val) => val === values[0])
    return { key, allSame }
  })

  const { sharedIds, uniqueBySeed } = findSharedNeighbors(
    doc,
    validCompareIds,
    depth,
  )

  const activeIds = new Set<string>([...validCompareIds, ...sharedIds])
  for (const set of uniqueBySeed.values()) {
    for (const id of set) activeIds.add(id)
  }

  // 1. Place top row of compared nodes centered on x = 0.
  const topSizes = compareNodes.map(sizeOf)
  const topWidth =
    topSizes.reduce((sum, s) => sum + s.width, 0) +
    Math.max(0, compareNodes.length - 1) * COMPARE_GAP
  const topHeight = Math.max(...topSizes.map((s) => s.height), 48)
  const topY = -220
  let cursorX = -topWidth / 2
  const topRects: Rect[] = []

  compareNodes.forEach((node, idx) => {
    const size = topSizes[idx]
    positions.set(node.id, { x: cursorX, y: topY })
    topRects.push({ x: cursorX, y: topY, ...size })
    cursorX += size.width + COMPARE_GAP
  })

  const topRawBounds = topRects.length
    ? boundsOf(topRects)
    : { x: -140, y: topY, width: 280, height: topHeight }
  const topRowRect: Rect = {
    x: topRawBounds.x - ZONE_PAD,
    y: topRawBounds.y - ZONE_PAD,
    width: topRawBounds.width + ZONE_PAD * 2,
    height: topRawBounds.height + ZONE_PAD * 2,
  }

  const allZoneRects: Rect[] = [topRowRect]
  const lowerStartY = topRowRect.y + topRowRect.height + SECTION_GAP_Y

  // 2. Measure columns for unique + shared zones so we can lay them out without overlap.
  const sharedNodes = doc.nodes.filter((n) => sharedIds.has(n.id))
  const uniqueEntries = validCompareIds.map((seedId) => {
    const set = uniqueBySeed.get(seedId) ?? new Set<string>()
    const nodes = doc.nodes.filter((n) => set.has(n.id))
    const seedNode = nodeById.get(seedId)!
    const width = nodes.length
      ? Math.max(...nodes.map((n) => sizeOf(n).width))
      : 220
    return {
      seedId,
      label: `Only ${getNodeDisplayLabel(seedNode)}`,
      nodes,
      width,
    }
  })

  let sharedRect: Rect | null = null
  const uniqueRects: { seedId: string; label: string; rect: Rect }[] = []

  if (uniqueEntries.length === 2) {
    // Classic Venn: [Unique A]  [Shared]  [Unique B]
    const sharedCols = sharedNodes.length > 4 ? 2 : 1
    const sharedColW = sharedNodes.length
      ? Math.max(...sharedNodes.map((n) => sizeOf(n).width))
      : 0
    const sharedBlockW =
      sharedNodes.length > 0
        ? sharedCols * sharedColW + (sharedCols - 1) * NODE_GAP_X
        : 0

    if (sharedNodes.length > 0) {
      const sRects: Rect[] = []
      const rowsCount = Math.ceil(sharedNodes.length / sharedCols)
      const startX = -sharedBlockW / 2
      for (let c = 0; c < sharedCols; c += 1) {
        let y = lowerStartY
        const colNodes = sharedNodes.slice(c * rowsCount, (c + 1) * rowsCount)
        for (const node of colNodes) {
          const size = sizeOf(node)
          const x = startX + c * (sharedColW + NODE_GAP_X)
          positions.set(node.id, { x, y })
          sRects.push({ x, y, ...size })
          y += size.height + NODE_GAP_Y
        }
      }
      const sb = boundsOf(sRects)
      sharedRect = {
        x: sb.x - ZONE_PAD,
        y: sb.y - ZONE_PAD - 20,
        width: sb.width + ZONE_PAD * 2,
        height: sb.height + ZONE_PAD * 2 + 20,
      }
      allZoneRects.push(sharedRect)
    }

    const leftEntry = uniqueEntries[0]
    const rightEntry = uniqueEntries[1]
    const halfCenter = sharedRect
      ? sharedRect.width / 2 + ZONE_GAP_X
      : ZONE_GAP_X / 2

    if (leftEntry.nodes.length > 0) {
      const leftX = -halfCenter - ZONE_PAD - leftEntry.width
      const rect = stackColumn(
        leftEntry.nodes,
        sizeOf,
        leftX,
        lowerStartY,
        positions,
      )
      if (rect) {
        uniqueRects.push({
          seedId: leftEntry.seedId,
          label: leftEntry.label,
          rect,
        })
        allZoneRects.push(rect)
      }
    }

    if (rightEntry.nodes.length > 0) {
      const rightX = halfCenter + ZONE_PAD
      const rect = stackColumn(
        rightEntry.nodes,
        sizeOf,
        rightX,
        lowerStartY,
        positions,
      )
      if (rect) {
        uniqueRects.push({
          seedId: rightEntry.seedId,
          label: rightEntry.label,
          rect,
        })
        allZoneRects.push(rect)
      }
    }
  } else {
    // 1 or 3+ seeds: Shared centered row above, unique columns side-by-side below.
    let nextY = lowerStartY
    if (sharedNodes.length > 0) {
      const sSizes = sharedNodes.map(sizeOf)
      const sWidth =
        sSizes.reduce((sum, s) => sum + s.width, 0) +
        Math.max(0, sharedNodes.length - 1) * NODE_GAP_X
      let sx = -sWidth / 2
      const sRects: Rect[] = []
      sharedNodes.forEach((node, idx) => {
        const size = sSizes[idx]
        positions.set(node.id, { x: sx, y: nextY })
        sRects.push({ x: sx, y: nextY, ...size })
        sx += size.width + NODE_GAP_X
      })
      const sb = boundsOf(sRects)
      sharedRect = {
        x: sb.x - ZONE_PAD,
        y: sb.y - ZONE_PAD - 20,
        width: sb.width + ZONE_PAD * 2,
        height: sb.height + ZONE_PAD * 2 + 20,
      }
      allZoneRects.push(sharedRect)
      nextY = sharedRect.y + sharedRect.height + SECTION_GAP_Y
    }

    const nonEmpty = uniqueEntries.filter((e) => e.nodes.length > 0)
    const totalUWidth =
      nonEmpty.reduce((sum, e) => sum + e.width + ZONE_PAD * 2, 0) +
      Math.max(0, nonEmpty.length - 1) * ZONE_GAP_X
    let ux = -totalUWidth / 2
    for (const entry of nonEmpty) {
      const rect = stackColumn(
        entry.nodes,
        sizeOf,
        ux + ZONE_PAD,
        nextY,
        positions,
      )
      if (rect) {
        uniqueRects.push({ seedId: entry.seedId, label: entry.label, rect })
        allZoneRects.push(rect)
      }
      ux += entry.width + ZONE_PAD * 2 + ZONE_GAP_X
    }
  }

  const stageBounds = boundsOf(allZoneRects)
  const others = doc.nodes.filter((n) => !activeIds.has(n.id))
  if (others.length > 0) {
    scatterAround(others, sizeOf, stageBounds, positions)
  }

  return {
    positions,
    geometry: {
      compareIds: validCompareIds,
      topRowRect,
      sharedRect,
      uniqueRects,
      compareKeys,
      activeIds,
    },
  }
}
