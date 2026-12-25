import type { Point, Rect, Size } from '../../geometry'
import { boundsOf } from '../geometry'
import type { EntityNodeType, MindMapDocument, MindMapNode } from '../model'
import {
  computeCardGridData,
  computeRelationMatrixData,
} from '../queries/matrix'
import { getNodeDisplayLabel } from '../queries/properties'
import { scatterAround } from './shared'

const CARD_CELL_PAD_X = 16
const CARD_CELL_PAD_Y = 16
const CARD_STACK_GAP = 12
const MIN_COL_WIDTH = 264
const MIN_ROW_HEIGHT = 84

const REL_HEADER_GAP = 24
const REL_CELL_GAP = 12

export type PivotMatrixConfig =
  | {
      mode: 'card-grid'
      entityType: EntityNodeType
      colKey: string
      rowKey: string
    }
  | {
      mode: 'relation-matrix'
      rowType: EntityNodeType
      colType: EntityNodeType
      maxHops?: 1 | 2
    }

export type PivotGeometry = {
  mode: 'card-grid' | 'relation-matrix'
  cols: {
    key: string
    label: string
    x: number
    width: number
    totalText?: string
    nodeId?: string
  }[]
  rows: {
    key: string
    label: string
    y: number
    height: number
    totalText?: string
    nodeId?: string
  }[]
  gridRect: Rect
  grandTotalText?: string
  cells: Map<
    string,
    { label: string; isMutating: boolean; isContrast: boolean; edgeIds: string[] }
  >
  activeIds: Set<string>
}

/**
 * Spatial Pivot / Matrix layout supporting two modes:
 * - `'card-grid'`: places entity cards into a 2D property/2-hop pivot grid.
 * - `'relation-matrix'`: places `rowType` nodes down the left axis and `colType`
 *   nodes across the top axis with relationship cells at intersections.
 */
export function computePivotMatrixLayout(
  doc: MindMapDocument,
  config: PivotMatrixConfig,
  sizeOf: (node: MindMapNode) => Size,
): { positions: Map<string, Point>; geometry: PivotGeometry } {
  const positions = new Map<string, Point>()
  const nodeById = new Map(doc.nodes.map((n) => [n.id, n]))

  if (config.mode === 'card-grid') {
    const data = computeCardGridData(
      doc,
      config.entityType,
      config.colKey,
      config.rowKey,
    )

    const colWidths = data.cols.map((col) => {
      let maxW = MIN_COL_WIDTH
      for (const id of col.nodeIds) {
        const node = nodeById.get(id)
        if (!node) continue
        maxW = Math.max(maxW, sizeOf(node).width + CARD_CELL_PAD_X * 2)
      }
      return maxW
    })

    const rowHeights = data.rows.map((row) => {
      let maxH = MIN_ROW_HEIGHT
      for (const col of data.cols) {
        const ids = data.cells.get(`${row.key}::${col.key}`) ?? []
        if (ids.length === 0) continue
        const stackH =
          ids.reduce((sum, id) => {
            const node = nodeById.get(id)
            return sum + (node ? sizeOf(node).height : 36)
          }, 0) +
          Math.max(0, ids.length - 1) * CARD_STACK_GAP +
          CARD_CELL_PAD_Y * 2
        maxH = Math.max(maxH, stackH)
      }
      return maxH
    })

    const totalW = colWidths.reduce((s, w) => s + w, 0)
    const totalH = rowHeights.reduce((s, h) => s + h, 0)
    const originX = -totalW / 2
    const originY = -totalH / 2

    let cx = originX
    const cols = data.cols.map((col, idx) => {
      const width = colWidths[idx]
      const entry = {
        key: col.key,
        label: col.label,
        x: cx,
        width,
        ...(col.aggregateText ? { totalText: col.aggregateText } : {}),
      }
      cx += width
      return entry
    })

    let cy = originY
    const rows = data.rows.map((row, idx) => {
      const height = rowHeights[idx]
      const entry = {
        key: row.key,
        label: row.label,
        y: cy,
        height,
        ...(row.aggregateText ? { totalText: row.aggregateText } : {}),
      }
      cy += height
      return entry
    })

    const activeIds = new Set<string>()
    for (const row of rows) {
      for (const col of cols) {
        const ids = data.cells.get(`${row.key}::${col.key}`) ?? []
        let y = row.y + CARD_CELL_PAD_Y
        for (const id of ids) {
          const node = nodeById.get(id)
          if (!node) continue
          const size = sizeOf(node)
          const x = col.x + (col.width - size.width) / 2
          positions.set(id, { x, y })
          activeIds.add(id)
          y += size.height + CARD_STACK_GAP
        }
      }
    }

    const gridRect: Rect = {
      x: originX,
      y: originY,
      width: Math.max(totalW, MIN_COL_WIDTH),
      height: Math.max(totalH, MIN_ROW_HEIGHT),
    }

    const others = doc.nodes.filter((n) => !activeIds.has(n.id))
    if (others.length > 0) {
      scatterAround(
        others,
        sizeOf,
        {
          x: gridRect.x - 160,
          y: gridRect.y - 64,
          width: gridRect.width + 180,
          height: gridRect.height + 112,
        },
        positions,
      )
    }

    return {
      positions,
      geometry: {
        mode: 'card-grid',
        cols,
        rows,
        gridRect,
        ...(data.grandTotalText ? { grandTotalText: data.grandTotalText } : {}),
        cells: new Map(),
        activeIds,
      },
    }
  }

  // Relation matrix mode
  const data = computeRelationMatrixData(
    doc,
    config.rowType,
    config.colType,
    config.maxHops ?? 1,
  )

  const rowHeaderWidth = Math.max(
    ...data.rows.map((n) => sizeOf(n).width),
    232,
  )
  const colHeaderHeight = Math.max(
    ...data.cols.map((n) => sizeOf(n).height),
    44,
  )

  const colWidths = data.cols.map((n) => Math.max(sizeOf(n).width, 180))
  const rowHeights = data.rows.map((n) => Math.max(sizeOf(n).height, 44))

  const gridW =
    colWidths.reduce((s, w) => s + w, 0) +
    Math.max(0, colWidths.length - 1) * REL_CELL_GAP
  const gridH =
    rowHeights.reduce((s, h) => s + h, 0) +
    Math.max(0, rowHeights.length - 1) * REL_CELL_GAP

  const totalW = rowHeaderWidth + REL_HEADER_GAP + gridW
  const totalH = colHeaderHeight + REL_HEADER_GAP + gridH

  const leftEdge = -totalW / 2
  const topEdge = -totalH / 2
  const gridOriginX = leftEdge + rowHeaderWidth + REL_HEADER_GAP
  const gridOriginY = topEdge + colHeaderHeight + REL_HEADER_GAP

  const activeIds = new Set<string>()
  const headerRects: Rect[] = []

  let cx = gridOriginX
  const cols = data.cols.map((node, idx) => {
    const width = colWidths[idx]
    const size = sizeOf(node)
    const x = cx + (width - size.width) / 2
    const y = topEdge + (colHeaderHeight - size.height)
    positions.set(node.id, { x, y })
    activeIds.add(node.id)
    headerRects.push({ x, y, ...size })
    const entry = {
      key: node.id,
      label: getNodeDisplayLabel(node),
      x: cx,
      width,
      nodeId: node.id,
    }
    cx += width + REL_CELL_GAP
    return entry
  })

  let cy = gridOriginY
  const rows = data.rows.map((node, idx) => {
    const height = rowHeights[idx]
    const size = sizeOf(node)
    const x = leftEdge + (rowHeaderWidth - size.width)
    const y = cy + (height - size.height) / 2
    positions.set(node.id, { x, y })
    activeIds.add(node.id)
    headerRects.push({ x, y, ...size })
    const entry = {
      key: node.id,
      label: getNodeDisplayLabel(node),
      y: cy,
      height,
      nodeId: node.id,
    }
    cy += height + REL_CELL_GAP
    return entry
  })

  const gridRect: Rect = {
    x: gridOriginX,
    y: gridOriginY,
    width: Math.max(gridW, 200),
    height: Math.max(gridH, 80),
  }

  const cells = new Map<
    string,
    { label: string; isMutating: boolean; isContrast: boolean; edgeIds: string[] }
  >()
  for (const [key, cell] of data.cells) {
    cells.set(key, {
      label: cell.label,
      isMutating: cell.isMutating,
      isContrast: cell.isContrast,
      edgeIds: cell.edgeIds,
    })
  }

  const stageBounds = boundsOf([...headerRects, gridRect])
  const others = doc.nodes.filter((n) => !activeIds.has(n.id))
  if (others.length > 0) {
    scatterAround(others, sizeOf, stageBounds, positions)
  }

  return {
    positions,
    geometry: {
      mode: 'relation-matrix',
      cols,
      rows,
      gridRect,
      cells,
      activeIds,
    },
  }
}
