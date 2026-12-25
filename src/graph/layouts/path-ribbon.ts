import type { Point, Rect, Size } from '../../geometry'
import { boundsOf } from '../geometry'
import type { MindMapDocument, MindMapNode } from '../model'
import type { GraphPath } from '../queries/paths'
import { scatterAround } from './shared'

const COLUMN_GAP = 140
const ROW_GAP = 28
const CORRIDOR_PADDING_Y = 48

export type RibbonColumn = {
  hop: number
  label: string
  x: number
  width: number
}

export type RibbonGeometry = {
  columns: RibbonColumn[]
  corridorTop: number
  corridorBottom: number
  ribbonNodeIds: Set<string>
  hopByNodeId: Map<string, number>
}

/**
 * Arranges nodes along one or more shortest/simple paths into left-to-right
 * hop columns centered on `anchorCenter`, scattering non-path nodes outside.
 */
export function computePathRibbonPositions(
  doc: MindMapDocument,
  orderedPaths: readonly GraphPath[],
  anchorCenter: Point,
  sizeOf: (node: MindMapNode) => Size,
): { positions: Map<string, Point>; geometry: RibbonGeometry } {
  const nodeById = new Map(doc.nodes.map((node) => [node.id, node]))
  const positions = new Map<string, Point>()
  const ribbonNodeIds = new Set<string>()
  const hopByNodeId = new Map<string, number>()

  if (orderedPaths.length === 0) {
    for (const node of doc.nodes) {
      positions.set(node.id, { x: node.x, y: node.y })
    }
    return {
      positions,
      geometry: {
        columns: [],
        corridorTop: anchorCenter.y - CORRIDOR_PADDING_Y,
        corridorBottom: anchorCenter.y + CORRIDOR_PADDING_Y,
        ribbonNodeIds,
        hopByNodeId,
      },
    }
  }

  let maxHop = 0
  for (const path of orderedPaths) {
    if (path.nodeIds.length - 1 > maxHop) {
      maxHop = path.nodeIds.length - 1
    }
  }

  const targetId = orderedPaths[0].nodeIds[orderedPaths[0].nodeIds.length - 1]

  for (const path of orderedPaths) {
    path.nodeIds.forEach((nodeId, idx) => {
      if (!nodeById.has(nodeId)) return
      ribbonNodeIds.add(nodeId)
      if (!hopByNodeId.has(nodeId)) {
        // Align the shared target node on the rightmost column.
        const assignedHop = nodeId === targetId ? maxHop : idx
        hopByNodeId.set(nodeId, assignedHop)
      }
    })
  }

  const nodesByHop = new Map<number, MindMapNode[]>()
  for (const [nodeId, hop] of hopByNodeId) {
    const node = nodeById.get(nodeId)
    if (!node) continue
    let list = nodesByHop.get(hop)
    if (!list) {
      list = []
      nodesByHop.set(hop, list)
    }
    list.push(node)
  }

  const sortedHops = [...nodesByHop.keys()].sort((a, b) => a - b)
  const colWidths = sortedHops.map((hop) => {
    const list = nodesByHop.get(hop) ?? []
    return Math.max(...list.map((node) => sizeOf(node).width), 200)
  })

  const totalWidth =
    colWidths.reduce((sum, w) => sum + w, 0) +
    Math.max(0, sortedHops.length - 1) * COLUMN_GAP

  let cursorX = anchorCenter.x - totalWidth / 2
  const columns: RibbonColumn[] = []
  const placedRects: Rect[] = []

  sortedHops.forEach((hop, idx) => {
    const list = nodesByHop.get(hop) ?? []
    const width = colWidths[idx]
    const label =
      hop === 0 ? 'Start' : hop === maxHop ? 'Target' : `Hop ${hop}`
    columns.push({ hop, label, x: cursorX, width })

    const totalHeight =
      list.reduce((sum, node) => sum + sizeOf(node).height, 0) +
      Math.max(0, list.length - 1) * ROW_GAP
    let cursorY = anchorCenter.y - totalHeight / 2

    for (const node of list) {
      const size = sizeOf(node)
      const x = cursorX + (width - size.width) / 2
      const y = cursorY
      positions.set(node.id, { x, y })
      placedRects.push({ x, y, ...size })
      cursorY += size.height + ROW_GAP
    }

    cursorX += width + COLUMN_GAP
  })

  const ribbonBounds = placedRects.length
    ? boundsOf(placedRects)
    : {
        x: anchorCenter.x - 100,
        y: anchorCenter.y - 40,
        width: 200,
        height: 80,
      }

  const corridorTop = ribbonBounds.y - CORRIDOR_PADDING_Y
  const corridorBottom =
    ribbonBounds.y + ribbonBounds.height + CORRIDOR_PADDING_Y

  const others = doc.nodes.filter((node) => !ribbonNodeIds.has(node.id))
  if (others.length > 0) {
    scatterAround(
      others,
      sizeOf,
      {
        x: ribbonBounds.x,
        y: corridorTop,
        width: ribbonBounds.width,
        height: corridorBottom - corridorTop,
      },
      positions,
    )
  }

  return {
    positions,
    geometry: {
      columns,
      corridorTop,
      corridorBottom,
      ribbonNodeIds,
      hopByNodeId,
    },
  }
}
