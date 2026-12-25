import type { Point, Rect, Size } from '../../geometry'
import {
  isEntityNode,
  isEntityNodeType,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapNode,
} from '../model'
import { getEntityTypeConfig } from '../node-types'
import { sortAxisLabels } from '../queries/matrix'
import {
  formatAggValue,
  getEntityProperty,
  getNodeDisplayLabel,
  getTypePropertyStats,
  parsePropertyNumber,
} from '../queries/properties'
import { evaluateRollup, type RollupSpec } from '../queries/rollup'
import { groupByEntityType } from './shared'

const COLUMN_GAP = 160
const CARD_ROW_GAP = 16
const SHEET_ROW_GAP = 6
const HEADER_HEIGHT = 42
const HEADER_GAP = 10
const FOOTER_HEIGHT = 36
const FOOTER_GAP = 10
export const BAND_HEADER_H = 30
const GRID_GAP = 12
const GRID_GROUP_GAP = 24
const GRID_COLUMNS = 3
const BAND_GAP = 14
const NAME_COL_WIDTH = 200
const PROP_COL_WIDTH = 132

export type SheetBand = {
  label: string
  value: string | null
  rect: Rect
  count: number
  framed?: boolean
  aggregateText?: string
}

export type SheetColumnHeader = {
  entityType: EntityNodeType
  label: string
  count: number
  rect: Rect
  isUnfolded: boolean
  columns?: {
    key: string
    label: string
    x: number
    width: number
    isRollup?: boolean
    rollupId?: string
  }[]
  footerRect?: Rect
  footerCells?: { x: number; width: number; text: string; key: string }[]
  bands?: SheetBand[]
}

export type SheetColumnsConfig = {
  gridTypes?: ReadonlySet<EntityNodeType>
  unfoldedTypes: ReadonlySet<EntityNodeType>
  sortBy?: ReadonlyMap<EntityNodeType, { key: string; dir: 'asc' | 'desc' }>
  groupBy?: ReadonlyMap<EntityNodeType, string>
  rollupsByType?: ReadonlyMap<EntityNodeType, readonly RollupSpec[]>
}

function sortNodesForSheet(
  nodes: readonly MindMapNode[],
  sortSpec: { key: string; dir: 'asc' | 'desc' } | undefined,
  rollupValues: Map<string, Map<string, number | null>>,
): MindMapNode[] {
  if (!sortSpec) return [...nodes]
  const { key, dir } = sortSpec
  const mult = dir === 'asc' ? 1 : -1

  return [...nodes].sort((a, b) => {
    if (key === '__label') {
      return getNodeDisplayLabel(a).localeCompare(getNodeDisplayLabel(b)) * mult
    }

    const rollupMap = rollupValues.get(key)
    if (rollupMap) {
      const va = rollupMap.get(a.id) ?? -Infinity
      const vb = rollupMap.get(b.id) ?? -Infinity
      return (va - vb) * mult
    }

    const rawA = getEntityProperty(a, key) ?? ''
    const rawB = getEntityProperty(b, key) ?? ''
    const numA = parsePropertyNumber(rawA)
    const numB = parsePropertyNumber(rawB)
    if (numA !== null && numB !== null) {
      return (numA - numB) * mult
    }
    return rawA.localeCompare(rawB) * mult
  })
}

function summarizeGroupCurrency(
  nodes: readonly MindMapNode[],
  aggKey?: string,
): string | undefined {
  if (!aggKey) return undefined
  let sum = 0
  let count = 0
  let sampleRaw: string | undefined
  for (const node of nodes) {
    const raw = getEntityProperty(node, aggKey)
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
 * Column layout where any entity type in `config.unfoldedTypes` widens into an
 * interactive live spreadsheet column (with typed property columns, rollup
 * columns, sorting, grouped bands, and aggregate footer cells) while remaining
 * columns show node cards as lists or grids. All three support grouped bands.
 */
export function computeSheetColumnsLayout(
  doc: MindMapDocument,
  config: SheetColumnsConfig,
  sizeOf: (node: MindMapNode) => Size,
): {
  positions: Map<string, Point>
  headers: SheetColumnHeader[]
  sheetWidthByNodeId: Map<string, number>
} {
  const positions = new Map<string, Point>()
  const headers: SheetColumnHeader[] = []
  const sheetWidthByNodeId = new Map<string, number>()

  const groups = groupByEntityType(doc.nodes, doc.entityTypes)

  // First pass: lay out each column starting at y = 0, then vertically center columns.
  type PendingColumn = {
    nodeIds: string[]
    header?: SheetColumnHeader
    totalHeight: number
  }
  const pending: PendingColumn[] = []
  let x = 0

  for (const group of groups) {
    const first = group[0]
    if (!first) continue

    if (!isEntityNodeType(first.type)) {
      // Built-in text nodes: simple vertical stack without entity sheet header.
      const colW = Math.max(...group.map((n) => sizeOf(n).width), 200)
      let y = 0
      for (const node of group) {
        const size = sizeOf(node)
        positions.set(node.id, { x, y })
        y += size.height + CARD_ROW_GAP
      }
      pending.push({
        nodeIds: group.map((n) => n.id),
        totalHeight: Math.max(0, y - CARD_ROW_GAP),
      })
      x += colW + COLUMN_GAP
      continue
    }

    const entityType = first.type
    const typeLabel =
      getEntityTypeConfig(doc.entityTypes, entityType)?.label ??
      entityType.replace(/^entity:/, '')
    const isUnfolded = config.unfoldedTypes.has(entityType)
    const rollups = config.rollupsByType?.get(entityType) ?? []

    // Precompute rollup values for sorting & footer aggregation.
    const rollupValues = new Map<string, Map<string, number | null>>()
    const rollupSample = new Map<string, string | undefined>()
    if (isUnfolded && rollups.length > 0) {
      for (const spec of rollups) {
        const byNode = new Map<string, number | null>()
        for (const node of group) {
          const res = evaluateRollup(doc, node.id, spec)
          byNode.set(node.id, res.value)
          if (
            rollupSample.get(spec.id) === undefined &&
            res.formatted &&
            res.formatted !== '—'
          ) {
            rollupSample.set(spec.id, res.formatted)
          }
        }
        rollupValues.set(spec.id, byNode)
      }
    }

    const sortedNodes = sortNodesForSheet(
      group,
      config.sortBy?.get(entityType),
      rollupValues,
    )

    const groupByKey = config.groupBy?.get(entityType)
    const stats =
      isUnfolded || groupByKey ? getTypePropertyStats(doc, entityType) : []
    const isGrid = !isUnfolded && config.gridTypes?.has(entityType)
    const placeBody = (width: number, stride: number, across: number) => {
      const gap = isGrid ? GRID_GAP : isUnfolded ? SHEET_ROW_GAP : CARD_ROW_GAP
      function placeRows(
        nodes: MindMapNode[],
        top: number,
        left = x,
        columns = across,
      ) {
        let bottom = top
        nodes.forEach((node, index) => {
          const column = index % columns
          if (column === 0 && index > 0) top = bottom + gap
          positions.set(node.id, { x: left + column * stride, y: top })
          bottom = Math.max(bottom, top + sizeOf(node).height)
        })
        return bottom
      }
      let y = HEADER_HEIGHT + HEADER_GAP

      let bands: SheetBand[] | undefined

      if (groupByKey) {
        const aggKey =
          stats.find((s) => s.isCurrency && s.key !== groupByKey)?.key ??
          stats.find(
            (s) =>
              s.isNumeric &&
              s.coverage >= 0.5 &&
              s.key !== groupByKey &&
              s.key.toLowerCase() !== 'year',
          )?.key

        const buckets = new Map<string, MindMapNode[]>()
        for (const node of sortedNodes) {
          const raw = isEntityNode(node)
            ? getEntityProperty(node, groupByKey)?.trim()
            : undefined
          const key = raw && raw.length > 0 ? raw : 'Unset'
          let list = buckets.get(key)
          if (!list) {
            list = []
            buckets.set(key, list)
          }
          list.push(node)
        }

        const orderedKeys = sortAxisLabels([...buckets.keys()], groupByKey)
        bands = []
        // A two-card group is narrower than two separately padded groups.
        // Track actual occupied spans so later rows can safely mix both.
        const groupWidth = (span: number) => span * stride + GRID_GAP
        const maxRight =
          x + across * groupWidth(1) + (across - 1) * GRID_GROUP_GAP
        const starts = new Set([x])
        const occupied = new Map<string, Rect>()
        const firstTop = y
        let usedWidth = 0
        for (const key of orderedKeys) {
          const list = buckets.get(key) ?? []
          const aggregateText = summarizeGroupCurrency(list, aggKey)
          let rect: Rect
          if (isGrid) {
            // Keep four cards in a square and let five fit beside a singleton.
            const compact =
              list.length === 4 || (list.length === 5 && orderedKeys.length > 1)
            const span = Math.min(across, compact ? 2 : list.length)
            const panelWidth = groupWidth(span)
            let left = x
            let top = Infinity
            for (const candidate of starts) {
              if (candidate + panelWidth > maxRight) continue
              let available = firstTop
              for (const panel of occupied.values()) {
                if (
                  candidate >= panel.x + panel.width + GRID_GROUP_GAP ||
                  candidate + panelWidth + GRID_GROUP_GAP <= panel.x
                )
                  continue
                available = Math.max(
                  available,
                  panel.y + panel.height + GRID_GROUP_GAP,
                )
              }
              if (available < top || (available === top && candidate < left)) {
                left = candidate
                top = available
              }
            }
            const bottom =
              placeRows(
                list,
                top + BAND_HEADER_H + GRID_GAP,
                left + GRID_GAP,
                span,
              ) + GRID_GAP
            rect = {
              x: left,
              y: top,
              width: panelWidth,
              height: bottom - top,
            }
            starts.add(left + panelWidth + GRID_GROUP_GAP)
            occupied.set(`${left}:${span}`, rect)
            usedWidth = Math.max(usedWidth, left - x + rect.width)
            y = Math.max(y, bottom)
          } else {
            const bottom = placeRows(list, y + BAND_HEADER_H + SHEET_ROW_GAP)
            rect = { x, y, width, height: bottom - y }
            y = bottom + BAND_GAP
          }
          bands.push({
            label: key,
            value: key === 'Unset' ? null : key,
            rect,
            ...(isGrid ? { framed: true } : {}),
            count: list.length,
            ...(aggregateText ? { aggregateText } : {}),
          })
        }
        if (isGrid) width = usedWidth
        else if (orderedKeys.length > 0) y -= BAND_GAP
      } else {
        y = placeRows(sortedNodes, y)
      }
      return { bottom: y, bands, width }
    }

    if (!isUnfolded) {
      const cardWidth = Math.max(
        ...sortedNodes.map((n) => sizeOf(n).width),
        232,
      )
      const across = isGrid
        ? Math.min(
            GRID_COLUMNS,
            sortedNodes.length === 4 && !groupByKey ? 2 : sortedNodes.length,
          )
        : 1
      const gap = isGrid ? GRID_GAP : CARD_ROW_GAP
      const stride = cardWidth + gap
      const { bottom, bands, width } = placeBody(
        across * stride - gap,
        stride,
        across,
      )
      const header: SheetColumnHeader = {
        entityType,
        label: typeLabel,
        count: sortedNodes.length,
        rect: { x, y: 0, width, height: HEADER_HEIGHT },
        isUnfolded: false,
        ...(bands ? { bands } : {}),
      }
      headers.push(header)
      pending.push({
        nodeIds: sortedNodes.map((n) => n.id),
        header,
        totalHeight: bottom,
      })
      x += width + COLUMN_GAP
      continue
    }

    // Unfolded spreadsheet column
    const columns: NonNullable<SheetColumnHeader['columns']> = []
    let colX = x
    columns.push({
      key: '__label',
      label: 'Name',
      x: colX,
      width: NAME_COL_WIDTH,
    })
    colX += NAME_COL_WIDTH

    for (const stat of stats) {
      columns.push({
        key: stat.key,
        label: stat.key,
        x: colX,
        width: PROP_COL_WIDTH,
      })
      colX += PROP_COL_WIDTH
    }

    for (const spec of rollups) {
      columns.push({
        key: spec.id,
        label: spec.label,
        x: colX,
        width: PROP_COL_WIDTH,
        isRollup: true,
        rollupId: spec.id,
      })
      colX += PROP_COL_WIDTH
    }

    const sheetWidth = colX - x
    for (const node of sortedNodes) {
      sheetWidthByNodeId.set(node.id, sheetWidth)
    }

    const headerRect: Rect = {
      x,
      y: 0,
      width: sheetWidth,
      height: HEADER_HEIGHT,
    }

    const { bottom: y, bands } = placeBody(sheetWidth, 0, 1)
    const footerY = y + FOOTER_GAP
    const footerRect: Rect = {
      x,
      y: footerY,
      width: sheetWidth,
      height: FOOTER_HEIGHT,
    }

    const footerCells: NonNullable<SheetColumnHeader['footerCells']> =
      columns.map((col) => {
        if (col.key === '__label') {
          return {
            x: col.x,
            width: col.width,
            text: `${sortedNodes.length} rows`,
            key: col.key,
          }
        }
        if (col.isRollup && col.rollupId) {
          const map = rollupValues.get(col.rollupId)
          const vals = [...(map?.values() ?? [])].filter(
            (v): v is number => v !== null,
          )
          const sum = vals.reduce((acc, v) => acc + v, 0)
          const sample = rollupSample.get(col.rollupId)
          return {
            x: col.x,
            width: col.width,
            text: vals.length > 0 ? formatAggValue(sum, sample) : '—',
            key: col.key,
          }
        }
        const stat = stats.find((s) => s.key === col.key)
        if (stat?.isNumeric) {
          let sum = 0
          let count = 0
          for (const node of sortedNodes) {
            const raw = getEntityProperty(node, col.key)
            const num = raw ? parsePropertyNumber(raw) : null
            if (num !== null) {
              sum += num
              count += 1
            }
          }
          const isAvg =
            col.key.toLowerCase() === 'hindex' ||
            col.key.toLowerCase() === 'sla' ||
            col.key.toLowerCase() === 'p99'
          const agg = count > 0 ? (isAvg ? sum / count : sum) : 0
          return {
            x: col.x,
            width: col.width,
            text: count > 0 ? formatAggValue(agg, stat.sampleValues[0]) : '—',
            key: col.key,
          }
        }
        return {
          x: col.x,
          width: col.width,
          text: stat ? `${stat.distinctValues.length} uniq` : '',
          key: col.key,
        }
      })

    const header: SheetColumnHeader = {
      entityType,
      label: typeLabel,
      count: sortedNodes.length,
      rect: headerRect,
      isUnfolded: true,
      columns,
      footerRect,
      footerCells,
      ...(bands ? { bands } : {}),
    }
    headers.push(header)
    pending.push({
      nodeIds: sortedNodes.map((n) => n.id),
      header,
      totalHeight: footerY + FOOTER_HEIGHT,
    })

    x += sheetWidth + COLUMN_GAP
  }

  // Vertically center each column around y = 0.
  for (const col of pending) {
    const offsetY = -col.totalHeight / 2
    for (const id of col.nodeIds) {
      const pos = positions.get(id)
      if (pos) positions.set(id, { x: pos.x, y: pos.y + offsetY })
    }
    if (col.header) {
      col.header.rect = {
        ...col.header.rect,
        y: col.header.rect.y + offsetY,
      }
      if (col.header.footerRect) {
        col.header.footerRect = {
          ...col.header.footerRect,
          y: col.header.footerRect.y + offsetY,
        }
      }
      if (col.header.bands) {
        col.header.bands = col.header.bands.map((band) => ({
          ...band,
          rect: { ...band.rect, y: band.rect.y + offsetY },
        }))
      }
    }
  }

  return { positions, headers, sheetWidthByNodeId }
}
