import type { Point, Rect, Size } from '../../geometry'
import { findAttribute } from '../attributes'
import { isDerivedKey } from '../derived-attributes'
import { boundsOf, contains } from '../geometry'
import {
  isEntityNode,
  isEntityNodeType,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapNode,
} from '../model'
import { getEntityTypeConfig } from '../node-types'
import { computeCardGridData, sortAxisLabels } from '../queries/matrix'
import {
  formatAggValue,
  getEntityProperty,
  getNodeDisplayLabel,
  getTypePropertyStats,
  parsePropertyNumber,
} from '../queries/properties'
import { evaluateRollup, type RollupSpec } from '../queries/rollup'
import { groupByEntityType } from './shared'

export const GROUP_HEADER_H = 34
export const SUBGROUP_HEADER_H = 28
export const GROUP_PAD = 12
export const GROUP_GAP = 32
export const SUBGROUP_GAP = 12
export const GROUP_NODE_GAP = 12
export const GROUP_GRID_GAP = 12
export const GROUP_GRID_COLUMNS = 3
export const GROUP_MIN_WIDTH = 256
export const GROUP_SHEET_ROW_HEIGHT = 38
export const GROUP_SHEET_ROW_GAP = 4
export const GROUP_TABLE_HEADER_H = 32
export const GROUP_TABLE_FOOTER_H = 32
const NAME_COL_WIDTH = 200
const PROP_COL_WIDTH = 132
const MATRIX_ROW_HEADER_W = 148
const MATRIX_MIN_CELL_H = 88
const SATELLITE_GAP = 56
const SATELLITE_STACK_GAP = 12

export type GroupItemStyle = 'list' | 'grid' | 'table' | 'free'

export type GroupSort = { key: string; dir: 'asc' | 'desc' }

export type GroupPropertyChange = { key: string; value: string | null }

export type GroupDropAssignment = {
  entityType?: EntityNodeType
  changes: GroupPropertyChange[]
  /** Crisp preview label shown during drag, e.g. `Stage → Won`. */
  previewLabel: string
}

export type GroupTableColumn = {
  key: string
  label: string
  x: number
  width: number
  isRollup?: boolean
  rollupId?: string
  rollupSpec?: RollupSpec
}

export type GroupFooterCell = {
  x: number
  width: number
  text: string
  key: string
}

export type ManualFrame = {
  id: string
  label: string
  nodeIds: string[]
  itemStyle?: GroupItemStyle
}

export type GroupContainer = {
  /** Stable ID within the active view, e.g. `type:entity:deal` or `prop:stage:Won`. */
  id: string
  kind:
    | 'entity-type'
    | 'property'
    | 'timeline'
    | 'matrix-cell'
    | 'subgroup'
    | 'frame'
  label: string
  count: number
  summary?: string
  entityType?: EntityNodeType
  propertyKey?: string
  propertyValue?: string | null
  rect: Rect
  headerRect: Rect
  itemStyle: GroupItemStyle
  /** True when the group has a saved 2D offset or Free-mode node offsets. */
  isDirty: boolean
  draggable: boolean
  supportsItemStyle: boolean
  nodeIds: string[]
  subGroups?: GroupContainer[]
  tableHeaderRect?: Rect
  columns?: GroupTableColumn[]
  footerRect?: Rect
  footerCells?: GroupFooterCell[]
  dropTarget?: GroupDropAssignment
  parentId?: string
}

export type CardGridRowHeader = {
  key: string
  label: string
  y: number
  height: number
  totalText?: string
}

export type CardGridMeta = {
  entityType: EntityNodeType
  colKey: string
  rowKey: string
  rows: CardGridRowHeader[]
  rowHeaderX: number
  rowHeaderWidth: number
  gridRect: Rect
  grandTotalText?: string
}

export type GroupLayoutOptions = {
  defaultItemStyle?: GroupItemStyle
  groupItemStyles?: Readonly<Partial<Record<string, GroupItemStyle>>>
  subGroupBy?: string | null
  /** Per-entity-type sub-group override (used by Graph Columns). */
  subGroupByType?: ReadonlyMap<EntityNodeType, string | null>
  /** Per-entity-type sort override (used by Graph Columns). */
  sortByType?: ReadonlyMap<EntityNodeType, GroupSort>
  sort?: GroupSort | null
  groupOffsets?: Readonly<Partial<Record<string, Point>>>
  freeNodeOffsets?: Readonly<
    Partial<Record<string, Readonly<Partial<Record<string, Point>>>>>
  >
  rollupsByType?: ReadonlyMap<EntityNodeType, readonly RollupSpec[]>
}

export type UnifiedGroupLayoutResult = {
  groups: GroupContainer[]
  positions: Map<string, Point>
  /** Auto-aligned node positions before `freeNodeOffsets` (still includes group offset). */
  autoPositions: Map<string, Point>
  widthByNodeId: Map<string, number>
  tableColumnsByNodeId: Map<string, GroupTableColumn[]>
  bounds: Rect | null
  cardGridMeta?: CardGridMeta
}

export type FloatingSatellite = {
  node: MindMapNode
  position: Point
  role: 'incoming' | 'outgoing'
  verb?: string
}

export type FloatingSatellitesResult = {
  satellites: FloatingSatellite[]
  positions: Map<string, Point>
}

export function formatPropertyKeyLabel(key: string): string {
  return key
    .split(/[-_.\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export function formatDropPreview(
  changes: readonly GroupPropertyChange[],
): string {
  return changes
    .map(
      ({ key, value }) =>
        `${formatPropertyKeyLabel(key)} → ${value ?? 'Unset'}`,
    )
    .join(' · ')
}

export function isWritableProperty(
  doc: MindMapDocument,
  entityType: EntityNodeType | undefined,
  key: string,
): boolean {
  if (!key || key.includes('.')) return false
  if (!entityType) return true
  const attr = findAttribute(doc, entityType, key)
  if (attr?.kind === 'relationship') return false
  if (isDerivedKey(doc, entityType, key)) return false
  return true
}

function summarizeNumericProperty(
  nodes: readonly MindMapNode[],
  aggKey?: string,
): string | undefined {
  if (!aggKey || nodes.length === 0) return undefined
  let sum = 0
  let count = 0
  let sampleRaw: string | undefined
  for (const node of nodes) {
    const raw = getEntityProperty(node, aggKey)
    if (raw === undefined) continue
    const parsed = parsePropertyNumber(raw)
    if (parsed === null) continue
    if (sampleRaw === undefined) sampleRaw = raw
    sum += parsed
    count += 1
  }
  return count > 0 ? formatAggValue(sum, sampleRaw) : undefined
}

function pickSummaryKey(
  doc: MindMapDocument,
  entityType: EntityNodeType | undefined,
  excludeKeys: readonly string[] = [],
): string | undefined {
  if (!entityType) return undefined
  const excluded = new Set(excludeKeys.map((k) => k.toLowerCase()))
  const stats = getTypePropertyStats(doc, entityType)
  const aggStat =
    stats.find((s) => s.isCurrency && !excluded.has(s.key.toLowerCase())) ??
    stats.find(
      (s) =>
        s.isNumeric &&
        s.coverage >= 0.5 &&
        !excluded.has(s.key.toLowerCase()) &&
        s.key.toLowerCase() !== 'year',
    )
  return aggStat?.key
}

function sortNodesForGroup(
  nodes: readonly MindMapNode[],
  sortSpec: GroupSort | null | undefined,
  rollupValues?: ReadonlyMap<string, ReadonlyMap<string, number | null>>,
): MindMapNode[] {
  if (!sortSpec) return [...nodes]
  const { key, dir } = sortSpec
  const mult = dir === 'asc' ? 1 : -1

  return [...nodes].sort((a, b) => {
    if (key === '__label') {
      return getNodeDisplayLabel(a).localeCompare(getNodeDisplayLabel(b)) * mult
    }
    const rollupMap = rollupValues?.get(key)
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

function buildTableSpec(
  doc: MindMapDocument,
  nodes: readonly MindMapNode[],
  entityType: EntityNodeType | undefined,
  rollups: readonly RollupSpec[],
  leftX: number,
) {
  const stats = entityType ? getTypePropertyStats(doc, entityType) : []
  const rollupValues = new Map<string, Map<string, number | null>>()
  const rollupSample = new Map<string, string | undefined>()

  for (const spec of rollups) {
    const byNode = new Map<string, number | null>()
    for (const node of nodes) {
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

  const columns: GroupTableColumn[] = []
  let colX = leftX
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
      rollupSpec: spec,
    })
    colX += PROP_COL_WIDTH
  }

  const tableWidth = Math.max(colX - leftX, GROUP_MIN_WIDTH - GROUP_PAD * 2)

  const footerCells: GroupFooterCell[] = columns.map((col) => {
    if (col.key === '__label') {
      return {
        x: col.x,
        width: col.width,
        text: `${nodes.length} rows`,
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
      for (const node of nodes) {
        const raw = getEntityProperty(node, col.key)
        const num = raw ? parsePropertyNumber(raw) : null
        if (num !== null) {
          sum += num
          count += 1
        }
      }
      const lower = col.key.toLowerCase()
      const isAvg = lower === 'hindex' || lower === 'sla' || lower === 'p99'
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

  return { columns, tableWidth, footerCells, rollupValues }
}

/** Shifts a GroupContainer and all its nested geometry by `(dx, dy)`. */
export function translateGroup(
  group: GroupContainer,
  dx: number,
  dy: number,
): GroupContainer {
  if (dx === 0 && dy === 0) return group
  return {
    ...group,
    rect: { ...group.rect, x: group.rect.x + dx, y: group.rect.y + dy },
    headerRect: {
      ...group.headerRect,
      x: group.headerRect.x + dx,
      y: group.headerRect.y + dy,
    },
    ...(group.tableHeaderRect
      ? {
          tableHeaderRect: {
            ...group.tableHeaderRect,
            x: group.tableHeaderRect.x + dx,
            y: group.tableHeaderRect.y + dy,
          },
        }
      : {}),
    ...(group.columns
      ? {
          columns: group.columns.map((col) => ({ ...col, x: col.x + dx })),
        }
      : {}),
    ...(group.footerRect
      ? {
          footerRect: {
            ...group.footerRect,
            x: group.footerRect.x + dx,
            y: group.footerRect.y + dy,
          },
        }
      : {}),
    ...(group.footerCells
      ? {
          footerCells: group.footerCells.map((cell) => ({
            ...cell,
            x: cell.x + dx,
          })),
        }
      : {}),
    ...(group.subGroups
      ? {
          subGroups: group.subGroups.map((sub) => translateGroup(sub, dx, dy)),
        }
      : {}),
  }
}

function isNonZeroPoint(point: Point | undefined): boolean {
  return Boolean(point && (Math.abs(point.x) > 0.5 || Math.abs(point.y) > 0.5))
}

function hasFreeOffsets(
  offsets: Readonly<Partial<Record<string, Point>>> | undefined,
  nodeIds: readonly string[],
): boolean {
  if (!offsets) return false
  return nodeIds.some((id) => isNonZeroPoint(offsets[id]))
}

type BodyLayoutResult = {
  width: number
  height: number
  positions: Map<string, Point>
  autoPositions: Map<string, Point>
  widthByNodeId: Map<string, number>
  tableColumnsByNodeId: Map<string, GroupTableColumn[]>
  tableHeaderRect?: Rect
  columns?: GroupTableColumn[]
  footerRect?: Rect
  footerCells?: GroupFooterCell[]
  subGroups?: GroupContainer[]
}

type SingleGroupBuildParams = {
  doc: MindMapDocument
  id: string
  kind: GroupContainer['kind']
  label: string
  nodes: readonly MindMapNode[]
  entityType?: EntityNodeType
  propertyKey?: string
  propertyValue?: string | null
  itemStyle: GroupItemStyle
  subGroupBy?: string | null
  sort?: GroupSort | null
  rollups?: readonly RollupSpec[]
  sizeOf: (node: MindMapNode) => Size
  groupOffset?: Point
  freeOffsets?: Readonly<Partial<Record<string, Point>>>
  minWidth?: number
  draggable?: boolean
  supportsItemStyle?: boolean
  dropTarget?: GroupDropAssignment
  summary?: string
  parentId?: string
  originX?: number
  originY?: number
}

function layoutNodeListBody(params: {
  doc: MindMapDocument
  nodes: readonly MindMapNode[]
  entityType?: EntityNodeType
  itemStyle: GroupItemStyle
  sort?: GroupSort | null
  rollups: readonly RollupSpec[]
  sizeOf: (node: MindMapNode) => Size
  originX: number
  originY: number
  minInnerWidth: number
  freeOffsets?: Readonly<Partial<Record<string, Point>>>
}): BodyLayoutResult {
  const {
    doc,
    nodes,
    entityType,
    itemStyle,
    sort,
    rollups,
    sizeOf,
    originX,
    originY,
    minInnerWidth,
    freeOffsets,
  } = params

  const positions = new Map<string, Point>()
  const autoPositions = new Map<string, Point>()
  const widthByNodeId = new Map<string, number>()
  const tableColumnsByNodeId = new Map<string, GroupTableColumn[]>()

  if (itemStyle === 'table') {
    const table = buildTableSpec(doc, nodes, entityType, rollups, originX)
    const sorted = sortNodesForGroup(nodes, sort, table.rollupValues)
    const tableHeaderRect: Rect = {
      x: originX,
      y: originY,
      width: table.tableWidth,
      height: GROUP_TABLE_HEADER_H,
    }
    let y = originY + GROUP_TABLE_HEADER_H + GROUP_SHEET_ROW_GAP
    for (const node of sorted) {
      const pt = { x: originX, y }
      positions.set(node.id, pt)
      autoPositions.set(node.id, pt)
      widthByNodeId.set(node.id, table.tableWidth)
      tableColumnsByNodeId.set(node.id, table.columns)
      y += GROUP_SHEET_ROW_HEIGHT + GROUP_SHEET_ROW_GAP
    }
    const footerY = Math.max(y + 4, originY + GROUP_TABLE_HEADER_H + 8)
    const footerRect: Rect = {
      x: originX,
      y: footerY,
      width: table.tableWidth,
      height: GROUP_TABLE_FOOTER_H,
    }
    return {
      width: Math.max(minInnerWidth, table.tableWidth),
      height: footerY + GROUP_TABLE_FOOTER_H - originY,
      positions,
      autoPositions,
      widthByNodeId,
      tableColumnsByNodeId,
      tableHeaderRect,
      columns: table.columns,
      footerRect,
      footerCells: table.footerCells,
    }
  }

  const sorted = sortNodesForGroup(nodes, sort)
  if (sorted.length === 0) {
    return {
      width: minInnerWidth,
      height: 36,
      positions,
      autoPositions,
      widthByNodeId,
      tableColumnsByNodeId,
    }
  }

  const cardWidth = Math.max(...sorted.map((n) => sizeOf(n).width), 232)

  if (itemStyle === 'grid') {
    const across = Math.min(
      GROUP_GRID_COLUMNS,
      sorted.length === 4 ? 2 : Math.max(1, sorted.length),
    )
    const stride = cardWidth + GROUP_GRID_GAP
    let rowTop = originY
    let rowBottom = originY
    sorted.forEach((node, index) => {
      const col = index % across
      if (col === 0 && index > 0) {
        rowTop = rowBottom + GROUP_GRID_GAP
      }
      const pt = { x: originX + col * stride, y: rowTop }
      positions.set(node.id, pt)
      autoPositions.set(node.id, pt)
      rowBottom = Math.max(rowBottom, rowTop + sizeOf(node).height)
    })
    const gridW = across * stride - GROUP_GRID_GAP
    return {
      width: Math.max(minInnerWidth, gridW),
      height: Math.max(36, rowBottom - originY),
      positions,
      autoPositions,
      widthByNodeId,
      tableColumnsByNodeId,
    }
  }

  if (itemStyle === 'free') {
    const across = Math.min(2, Math.max(1, sorted.length))
    const stride = cardWidth + GROUP_GRID_GAP
    let rowTop = originY
    let rowBottom = originY
    let minX = originX
    let minY = originY
    let maxX = originX + minInnerWidth
    let maxY = originY + 36

    sorted.forEach((node, index) => {
      const col = index % across
      if (col === 0 && index > 0) {
        rowTop = rowBottom + GROUP_GRID_GAP
      }
      const autoPt = { x: originX + col * stride, y: rowTop }
      autoPositions.set(node.id, autoPt)
      const localOffset = freeOffsets?.[node.id]
      const placedPt = localOffset
        ? { x: autoPt.x + localOffset.x, y: autoPt.y + localOffset.y }
        : autoPt
      positions.set(node.id, placedPt)
      const size = sizeOf(node)
      rowBottom = Math.max(rowBottom, rowTop + size.height)
      minX = Math.min(minX, placedPt.x)
      minY = Math.min(minY, placedPt.y)
      maxX = Math.max(maxX, placedPt.x + size.width)
      maxY = Math.max(maxY, placedPt.y + size.height)
    })

    // Shift nodes inside free body if a node was dragged left/up of origin so container encloses all cleanly.
    const shiftX = minX < originX ? originX - minX : 0
    const shiftY = minY < originY ? originY - minY : 0
    if (shiftX > 0 || shiftY > 0) {
      for (const node of sorted) {
        const p = positions.get(node.id)!
        positions.set(node.id, { x: p.x + shiftX, y: p.y + shiftY })
      }
      maxX += shiftX
      maxY += shiftY
    }

    return {
      width: Math.max(minInnerWidth, maxX - originX),
      height: Math.max(36, maxY - originY),
      positions,
      autoPositions,
      widthByNodeId,
      tableColumnsByNodeId,
    }
  }

  // Default: 'list'
  const listWidth = Math.max(minInnerWidth, cardWidth)
  let y = originY
  for (const node of sorted) {
    const pt = { x: originX, y }
    positions.set(node.id, pt)
    autoPositions.set(node.id, pt)
    if (listWidth !== sizeOf(node).width) {
      widthByNodeId.set(node.id, listWidth)
    }
    y += sizeOf(node).height + GROUP_NODE_GAP
  }
  return {
    width: listWidth,
    height: Math.max(36, y - GROUP_NODE_GAP - originY),
    positions,
    autoPositions,
    widthByNodeId,
    tableColumnsByNodeId,
  }
}

/**
 * Builds one normalized `GroupContainer` at `(originX, originY)` (plus optional
 * `groupOffset`), supporting all four item styles (`list | grid | table | free`)
 * and optional nested `subGroupBy` using the exact same container grammar.
 */
export function buildSingleGroupContainer(params: SingleGroupBuildParams): {
  group: GroupContainer
  positions: Map<string, Point>
  autoPositions: Map<string, Point>
  widthByNodeId: Map<string, number>
  tableColumnsByNodeId: Map<string, GroupTableColumn[]>
} {
  const {
    doc,
    id,
    kind,
    label,
    nodes,
    entityType,
    propertyKey,
    propertyValue,
    itemStyle,
    subGroupBy,
    sort,
    rollups = [],
    sizeOf,
    groupOffset,
    freeOffsets,
    minWidth = GROUP_MIN_WIDTH,
    draggable = true,
    supportsItemStyle = true,
    dropTarget,
    parentId,
    originX = 0,
    originY = 0,
  } = params

  const isSubGroup = kind === 'subgroup'
  const headerH = isSubGroup ? SUBGROUP_HEADER_H : GROUP_HEADER_H
  const effectiveSubGroupBy =
    !isSubGroup &&
    subGroupBy &&
    subGroupBy !== propertyKey &&
    nodes.length > 0
      ? subGroupBy
      : null

  const summaryKey = pickSummaryKey(
    doc,
    entityType,
    [propertyKey, effectiveSubGroupBy].filter((k): k is string => Boolean(k)),
  )
  const summary =
    params.summary ?? summarizeNumericProperty(nodes, summaryKey)

  const positions = new Map<string, Point>()
  const autoPositions = new Map<string, Point>()
  const widthByNodeId = new Map<string, number>()
  const tableColumnsByNodeId = new Map<string, GroupTableColumn[]>()

  const bodyX = originX + GROUP_PAD
  const bodyY = originY + headerH + GROUP_PAD
  const minInnerWidth = Math.max(220, minWidth - GROUP_PAD * 2)

  let innerWidth = minInnerWidth
  let innerHeight = 36
  let subGroups: GroupContainer[] | undefined
  let tableHeaderRect: Rect | undefined
  let columns: GroupTableColumn[] | undefined
  let footerRect: Rect | undefined
  let footerCells: GroupFooterCell[] | undefined

  if (effectiveSubGroupBy) {
    const buckets = new Map<string, MindMapNode[]>()
    for (const node of nodes) {
      const raw = isEntityNode(node)
        ? getEntityProperty(node, effectiveSubGroupBy)?.trim()
        : undefined
      const key = raw && raw.length > 0 ? raw : 'Unset'
      let list = buckets.get(key)
      if (!list) {
        list = []
        buckets.set(key, list)
      }
      list.push(node)
    }
    const orderedKeys = sortAxisLabels([...buckets.keys()], effectiveSubGroupBy)

    const builtSubs: Array<{
      group: GroupContainer
      positions: Map<string, Point>
      autoPositions: Map<string, Point>
      widthByNodeId: Map<string, number>
      tableColumnsByNodeId: Map<string, GroupTableColumn[]>
    }> = []

    let cursorY = bodyY
    for (const key of orderedKeys) {
      const list = buckets.get(key) ?? []
      const subValue = key === 'Unset' ? null : key
      const subChanges: GroupPropertyChange[] = []
      if (dropTarget) {
        subChanges.push(...dropTarget.changes)
      }
      if (isWritableProperty(doc, entityType, effectiveSubGroupBy)) {
        subChanges.push({ key: effectiveSubGroupBy, value: subValue })
      }
      const subDropTarget: GroupDropAssignment | undefined =
        subChanges.length > 0
          ? {
              ...(entityType ? { entityType } : {}),
              changes: subChanges,
              previewLabel: formatDropPreview(subChanges),
            }
          : undefined

      const subBuilt = buildSingleGroupContainer({
        doc,
        id: `${id}::sub:${effectiveSubGroupBy}:${key}`,
        kind: 'subgroup',
        label: key,
        nodes: list,
        entityType,
        propertyKey: effectiveSubGroupBy,
        propertyValue: subValue,
        itemStyle,
        sort,
        rollups,
        sizeOf,
        freeOffsets,
        minWidth: minInnerWidth,
        draggable: false,
        supportsItemStyle: false,
        dropTarget: subDropTarget,
        parentId: id,
        originX: bodyX,
        originY: cursorY,
      })
      builtSubs.push(subBuilt)
      innerWidth = Math.max(innerWidth, subBuilt.group.rect.width)
      cursorY += subBuilt.group.rect.height + SUBGROUP_GAP
    }

    // Equalize nested subgroup widths to match the widest subgroup cleanly.
    subGroups = builtSubs.map((entry) => {
      const g = entry.group
      const expanded: GroupContainer =
        g.rect.width < innerWidth
          ? {
              ...g,
              rect: { ...g.rect, width: innerWidth },
              headerRect: { ...g.headerRect, width: innerWidth },
            }
          : g
      for (const [nid, pt] of entry.positions) positions.set(nid, pt)
      for (const [nid, pt] of entry.autoPositions) autoPositions.set(nid, pt)
      for (const [nid, w] of entry.widthByNodeId) widthByNodeId.set(nid, w)
      if (itemStyle === 'list' && g.rect.width < innerWidth) {
        const stretchedW = innerWidth - GROUP_PAD * 2
        for (const nid of g.nodeIds) widthByNodeId.set(nid, stretchedW)
      }
      for (const [nid, cols] of entry.tableColumnsByNodeId) {
        tableColumnsByNodeId.set(nid, cols)
      }
      return expanded
    })

    innerHeight = Math.max(36, cursorY - SUBGROUP_GAP - bodyY)
  } else {
    const body = layoutNodeListBody({
      doc,
      nodes,
      entityType,
      itemStyle,
      sort,
      rollups,
      sizeOf,
      originX: bodyX,
      originY: bodyY,
      minInnerWidth,
      freeOffsets,
    })
    innerWidth = body.width
    innerHeight = body.height
    for (const [nid, pt] of body.positions) positions.set(nid, pt)
    for (const [nid, pt] of body.autoPositions) autoPositions.set(nid, pt)
    for (const [nid, w] of body.widthByNodeId) widthByNodeId.set(nid, w)
    for (const [nid, cols] of body.tableColumnsByNodeId) {
      tableColumnsByNodeId.set(nid, cols)
    }
    tableHeaderRect = body.tableHeaderRect
    columns = body.columns
    footerRect = body.footerRect
    footerCells = body.footerCells
  }

  const totalWidth = innerWidth + GROUP_PAD * 2
  const totalHeight = headerH + GROUP_PAD + innerHeight + GROUP_PAD
  const nodeIds = nodes.map((n) => n.id)
  const ox = groupOffset?.x ?? 0
  const oy = groupOffset?.y ?? 0
  const isDirty =
    isNonZeroPoint(groupOffset) ||
    (itemStyle === 'free' && hasFreeOffsets(freeOffsets, nodeIds))

  let group: GroupContainer = {
    id,
    kind,
    label,
    count: nodes.length,
    ...(summary ? { summary } : {}),
    ...(entityType ? { entityType } : {}),
    ...(propertyKey ? { propertyKey } : {}),
    ...(propertyValue !== undefined ? { propertyValue } : {}),
    rect: { x: originX, y: originY, width: totalWidth, height: totalHeight },
    headerRect: { x: originX, y: originY, width: totalWidth, height: headerH },
    itemStyle,
    isDirty,
    draggable,
    supportsItemStyle,
    nodeIds,
    ...(subGroups ? { subGroups } : {}),
    ...(tableHeaderRect ? { tableHeaderRect } : {}),
    ...(columns ? { columns } : {}),
    ...(footerRect ? { footerRect } : {}),
    ...(footerCells ? { footerCells } : {}),
    ...(dropTarget ? { dropTarget } : {}),
    ...(parentId ? { parentId } : {}),
  }

  if (ox !== 0 || oy !== 0) {
    group = translateGroup(group, ox, oy)
    for (const [nid, pt] of positions) {
      positions.set(nid, { x: pt.x + ox, y: pt.y + oy })
    }
    for (const [nid, pt] of autoPositions) {
      autoPositions.set(nid, { x: pt.x + ox, y: pt.y + oy })
    }
  }

  return {
    group,
    positions,
    autoPositions,
    widthByNodeId,
    tableColumnsByNodeId,
  }
}

/**
 * Arranges visible nodes into one unified `GroupContainer` per Entity Type
 * (and optional built-in Text nodes). Powers Graph Columns and single-type Table views.
 */
export function computeEntityTypeGroupsLayout(
  doc: MindMapDocument,
  options: GroupLayoutOptions & {
    /** Restrict to a single entity type (e.g. Table view). */
    onlyEntityType?: EntityNodeType
  },
  sizeOf: (node: MindMapNode) => Size,
): UnifiedGroupLayoutResult {
  const rawGroups = groupByEntityType(doc.nodes, doc.entityTypes).filter(
    (list) =>
      !options.onlyEntityType || list[0]?.type === options.onlyEntityType,
  )

  const positions = new Map<string, Point>()
  const autoPositions = new Map<string, Point>()
  const widthByNodeId = new Map<string, number>()
  const tableColumnsByNodeId = new Map<string, GroupTableColumn[]>()

  const built: Array<{
    group: GroupContainer
    positions: Map<string, Point>
    autoPositions: Map<string, Point>
    widthByNodeId: Map<string, number>
    tableColumnsByNodeId: Map<string, GroupTableColumn[]>
    baseOffset: Point
  }> = []

  let cursorX = 0
  for (const list of rawGroups) {
    const first = list[0]
    if (!first) continue
    const entityType = isEntityNodeType(first.type) ? first.type : undefined
    const groupId = `type:${first.type}`
    const label = entityType
      ? (getEntityTypeConfig(doc.entityTypes, entityType)?.label ??
        entityType.replace(/^entity:/, ''))
      : 'Notes'
    const itemStyle =
      options.groupItemStyles?.[groupId] ?? options.defaultItemStyle ?? 'list'

    const typeSubGroup = entityType
      ? options.subGroupByType?.get(entityType)
      : undefined
    const subGroupBy =
      typeSubGroup !== undefined ? typeSubGroup : (options.subGroupBy ?? null)
    const sort =
      (entityType ? options.sortByType?.get(entityType) : undefined) ??
      options.sort ??
      null
    const rollups = entityType
      ? (options.rollupsByType?.get(entityType) ?? [])
      : []

    const res = buildSingleGroupContainer({
      doc,
      id: groupId,
      kind: 'entity-type',
      label,
      nodes: list,
      entityType,
      itemStyle,
      subGroupBy,
      sort,
      rollups,
      sizeOf,
      groupOffset: options.groupOffsets?.[groupId],
      freeOffsets: options.freeNodeOffsets?.[groupId],
      originX: cursorX,
      originY: 0,
    })

    const savedOffset = options.groupOffsets?.[groupId] ?? { x: 0, y: 0 }
    built.push({ ...res, baseOffset: savedOffset })
    cursorX += res.group.rect.width + GROUP_GAP
  }

  // Center the row of groups horizontally & align their un-offset tops cleanly around y = 0.
  const totalW = Math.max(0, cursorX - GROUP_GAP)
  const shiftX = -totalW / 2
  const maxHeight = Math.max(
    ...built.map((b) => b.group.rect.height),
    0,
  )
  const shiftY = -maxHeight / 2

  const groups: GroupContainer[] = []
  for (const entry of built) {
    const shifted = translateGroup(entry.group, shiftX, shiftY)
    groups.push(shifted)
    for (const [nid, pt] of entry.positions) {
      positions.set(nid, { x: pt.x + shiftX, y: pt.y + shiftY })
    }
    for (const [nid, pt] of entry.autoPositions) {
      autoPositions.set(nid, { x: pt.x + shiftX, y: pt.y + shiftY })
    }
    for (const [nid, w] of entry.widthByNodeId) widthByNodeId.set(nid, w)
    for (const [nid, cols] of entry.tableColumnsByNodeId) {
      tableColumnsByNodeId.set(
        nid,
        cols.map((c) => ({ ...c, x: c.x + shiftX })),
      )
    }
  }

  const bounds = groups.length ? boundsOf(groups.map((g) => g.rect)) : null
  return {
    groups,
    positions,
    autoPositions,
    widthByNodeId,
    tableColumnsByNodeId,
    bounds,
  }
}

/**
 * Arranges entities of `entityType` (or all entity nodes if omitted) into
 * ordered Property / Timeline Group containers. Permanent neighbor rails are
 * intentionally omitted; unshown 1-hop neighbors float on selection instead.
 */
export function computePropertyGroupsLayout(
  doc: MindMapDocument,
  config: {
    entityType?: EntityNodeType
    propertyKey: string
    isTimeline?: boolean
  },
  options: GroupLayoutOptions,
  sizeOf: (node: MindMapNode) => Size,
): UnifiedGroupLayoutResult & { isTimeline: boolean } {
  const primaryNodes = doc.nodes.filter(
    (node) =>
      isEntityNode(node) &&
      (!config.entityType || node.type === config.entityType),
  )

  const buckets = new Map<string, MindMapNode[]>()
  for (const node of primaryNodes) {
    const raw = getEntityProperty(node, config.propertyKey)?.trim()
    const key = raw && raw.length > 0 ? raw : 'Unset'
    let list = buckets.get(key)
    if (!list) {
      list = []
      buckets.set(key, list)
    }
    list.push(node)
  }

  const rawKeys = [...buckets.keys()]
  const nonUnset = rawKeys.filter((k) => k !== 'Unset')
  const looksLikeYears =
    nonUnset.length > 0 && nonUnset.every((v) => /^\d{4}$/.test(v))
  const isTimeline =
    config.isTimeline ??
    (config.propertyKey.toLowerCase() === 'year' || looksLikeYears)

  const orderedKeys = sortAxisLabels(rawKeys, config.propertyKey)
  const writable = isWritableProperty(doc, config.entityType, config.propertyKey)

  const built: Array<{
    group: GroupContainer
    positions: Map<string, Point>
    autoPositions: Map<string, Point>
    widthByNodeId: Map<string, number>
    tableColumnsByNodeId: Map<string, GroupTableColumn[]>
  }> = []

  let cursorX = 0
  for (const key of orderedKeys) {
    const list = buckets.get(key) ?? []
    const groupId = `prop:${config.propertyKey}:${key}`
    const itemStyle =
      options.groupItemStyles?.[groupId] ?? options.defaultItemStyle ?? 'list'
    const propValue = key === 'Unset' ? null : key
    const dropTarget: GroupDropAssignment | undefined = writable
      ? {
          ...(config.entityType ? { entityType: config.entityType } : {}),
          changes: [{ key: config.propertyKey, value: propValue }],
          previewLabel: formatDropPreview([
            { key: config.propertyKey, value: propValue },
          ]),
        }
      : undefined
    const rollups = config.entityType
      ? (options.rollupsByType?.get(config.entityType) ?? [])
      : []

    const res = buildSingleGroupContainer({
      doc,
      id: groupId,
      kind: isTimeline ? 'timeline' : 'property',
      label: key,
      nodes: list,
      entityType: config.entityType,
      propertyKey: config.propertyKey,
      propertyValue: propValue,
      itemStyle,
      subGroupBy: options.subGroupBy,
      sort: options.sort,
      rollups,
      sizeOf,
      groupOffset: options.groupOffsets?.[groupId],
      freeOffsets: options.freeNodeOffsets?.[groupId],
      dropTarget,
      originX: cursorX,
      originY: 0,
    })

    built.push(res)
    cursorX += res.group.rect.width + GROUP_GAP
  }

  const maxH = Math.max(...built.map((b) => b.group.rect.height), 0)
  const totalW = Math.max(0, cursorX - GROUP_GAP)
  const shiftX = -totalW / 2
  const shiftY = -maxH / 2

  const groups: GroupContainer[] = []
  const positions = new Map<string, Point>()
  const autoPositions = new Map<string, Point>()
  const widthByNodeId = new Map<string, number>()
  const tableColumnsByNodeId = new Map<string, GroupTableColumn[]>()

  for (const entry of built) {
    // Equalize lane heights (when un-offset) for crisp visual alignment across columns.
    const equalized: GroupContainer =
      entry.group.rect.height < maxH
        ? { ...entry.group, rect: { ...entry.group.rect, height: maxH } }
        : entry.group
    const shifted = translateGroup(equalized, shiftX, shiftY)
    groups.push(shifted)
    for (const [nid, pt] of entry.positions) {
      positions.set(nid, { x: pt.x + shiftX, y: pt.y + shiftY })
    }
    for (const [nid, pt] of entry.autoPositions) {
      autoPositions.set(nid, { x: pt.x + shiftX, y: pt.y + shiftY })
    }
    for (const [nid, w] of entry.widthByNodeId) widthByNodeId.set(nid, w)
    for (const [nid, cols] of entry.tableColumnsByNodeId) {
      tableColumnsByNodeId.set(
        nid,
        cols.map((c) => ({ ...c, x: c.x + shiftX })),
      )
    }
  }

  const bounds = groups.length ? boundsOf(groups.map((g) => g.rect)) : null
  return {
    groups,
    positions,
    autoPositions,
    widthByNodeId,
    tableColumnsByNodeId,
    bounds,
    isTimeline,
  }
}

/**
 * Arranges entities into a 2D Card-Grid Matrix (`colKey × rowKey`) using the
 * unified `GroupContainer` grammar: one top-level Group per column with
 * aligned row-cell Sub-Groups inside each column.
 */
export function computeCardGridGroupsLayout(
  doc: MindMapDocument,
  config: {
    entityType: EntityNodeType
    colKey: string
    rowKey: string
  },
  options: GroupLayoutOptions,
  sizeOf: (node: MindMapNode) => Size,
): UnifiedGroupLayoutResult {
  const data = computeCardGridData(
    doc,
    config.entityType,
    config.colKey,
    config.rowKey,
  )
  const nodeById = new Map(doc.nodes.map((n) => [n.id, n]))
  const colWritable = isWritableProperty(doc, config.entityType, config.colKey)
  const rowWritable = isWritableProperty(doc, config.entityType, config.rowKey)
  const rollups = options.rollupsByType?.get(config.entityType) ?? []

  // First pass: measure every (row, col) cell body using the column's itemStyle.
  type CellBuilt = {
    rowKey: string
    colKey: string
    nodes: MindMapNode[]
    body: BodyLayoutResult
    dropTarget?: GroupDropAssignment
  }

  const colStyles = data.cols.map((col) => {
    const groupId = `col:${config.colKey}:${col.key}`
    return options.groupItemStyles?.[groupId] ?? options.defaultItemStyle ?? 'list'
  })

  const cellGrid: CellBuilt[][] = data.rows.map((row) =>
    data.cols.map((col, colIdx) => {
      const ids = data.cells.get(`${row.key}::${col.key}`) ?? []
      const nodes = ids.flatMap((id) => nodeById.get(id) ?? [])
      const colGroupId = `col:${config.colKey}:${col.key}`
      const itemStyle = colStyles[colIdx]
      const body = layoutNodeListBody({
        doc,
        nodes,
        entityType: config.entityType,
        itemStyle,
        sort: options.sort,
        rollups,
        sizeOf,
        originX: 0,
        originY: 0,
        minInnerWidth: GROUP_MIN_WIDTH - GROUP_PAD * 2,
        freeOffsets: options.freeNodeOffsets?.[colGroupId],
      })

      const changes: GroupPropertyChange[] = []
      if (colWritable) {
        changes.push({
          key: config.colKey,
          value: col.key === 'Unset' ? null : col.key,
        })
      }
      if (rowWritable) {
        changes.push({
          key: config.rowKey,
          value: row.key === 'Unset' ? null : row.key,
        })
      }
      const dropTarget: GroupDropAssignment | undefined =
        changes.length > 0
          ? {
              entityType: config.entityType,
              changes,
              previewLabel: formatDropPreview(changes),
            }
          : undefined

      return { rowKey: row.key, colKey: col.key, nodes, body, dropTarget }
    }),
  )

  const colWidths = data.cols.map((_, colIdx) => {
    let maxW = GROUP_MIN_WIDTH
    for (let r = 0; r < data.rows.length; r += 1) {
      maxW = Math.max(maxW, cellGrid[r][colIdx].body.width + GROUP_PAD * 2)
    }
    return maxW
  })

  const rowHeights = data.rows.map((_, rowIdx) => {
    let maxH = MATRIX_MIN_CELL_H
    for (let c = 0; c < data.cols.length; c += 1) {
      const cell = cellGrid[rowIdx][c]
      const needed =
        cell.nodes.length > 0
          ? SUBGROUP_HEADER_H + GROUP_PAD * 2 + cell.body.height
          : MATRIX_MIN_CELL_H
      maxH = Math.max(maxH, needed)
    }
    return maxH
  })

  const totalGridW =
    colWidths.reduce((s, w) => s + w, 0) +
    Math.max(0, colWidths.length - 1) * 12
  const totalGridH = rowHeights.reduce((s, h) => s + h, 0)
  const originX = -totalGridW / 2
  const originY = -totalGridH / 2

  const rowHeaders: CardGridRowHeader[] = []
  let ry = originY
  for (let r = 0; r < data.rows.length; r += 1) {
    const row = data.rows[r]
    const height = rowHeights[r]
    rowHeaders.push({
      key: row.key,
      label: row.label,
      y: ry,
      height,
      ...(row.aggregateText ? { totalText: row.aggregateText } : {}),
    })
    ry += height
  }

  const positions = new Map<string, Point>()
  const autoPositions = new Map<string, Point>()
  const widthByNodeId = new Map<string, number>()
  const tableColumnsByNodeId = new Map<string, GroupTableColumn[]>()
  const groups: GroupContainer[] = []

  let cx = originX
  for (let c = 0; c < data.cols.length; c += 1) {
    const col = data.cols[c]
    const colW = colWidths[c]
    const colGroupId = `col:${config.colKey}:${col.key}`
    const itemStyle = colStyles[c]
    const offset = options.groupOffsets?.[colGroupId]
    const ox = offset?.x ?? 0
    const oy = offset?.y ?? 0

    const subGroups: GroupContainer[] = []
    const colNodeIds: string[] = []

    for (let r = 0; r < data.rows.length; r += 1) {
      const row = rowHeaders[r]
      const cell = cellGrid[r][c]
      const cellX = cx + ox
      const cellY = row.y + oy
      const bodyLeft = cellX + GROUP_PAD
      const bodyTop = cellY + SUBGROUP_HEADER_H + GROUP_PAD

      for (const node of cell.nodes) {
        colNodeIds.push(node.id)
        const relPos = cell.body.positions.get(node.id)
        const relAuto = cell.body.autoPositions.get(node.id)
        if (relPos) {
          positions.set(node.id, {
            x: bodyLeft + relPos.x,
            y: bodyTop + relPos.y,
          })
        }
        if (relAuto) {
          autoPositions.set(node.id, {
            x: bodyLeft + relAuto.x,
            y: bodyTop + relAuto.y,
          })
        }
        const w =
          itemStyle === 'list'
            ? colW - GROUP_PAD * 2
            : cell.body.widthByNodeId.get(node.id)
        if (w !== undefined && w !== sizeOf(node).width) {
          widthByNodeId.set(node.id, w)
        }
        const cols = cell.body.tableColumnsByNodeId.get(node.id)
        if (cols) {
          tableColumnsByNodeId.set(
            node.id,
            cols.map((colDef) => ({ ...colDef, x: colDef.x + bodyLeft })),
          )
        }
      }

      const cellSummary = summarizeNumericProperty(cell.nodes, data.aggPropertyKey)

      subGroups.push({
        id: `cell:${row.key}::${col.key}`,
        kind: 'matrix-cell',
        label: row.label,
        count: cell.nodes.length,
        ...(cellSummary ? { summary: cellSummary } : {}),
        entityType: config.entityType,
        propertyKey: config.rowKey,
        propertyValue: row.key === 'Unset' ? null : row.key,
        rect: { x: cellX, y: cellY, width: colW, height: row.height },
        headerRect: {
          x: cellX,
          y: cellY,
          width: colW,
          height: SUBGROUP_HEADER_H,
        },
        itemStyle,
        isDirty: false,
        draggable: false,
        supportsItemStyle: false,
        nodeIds: cell.nodes.map((n) => n.id),
        ...(cell.body.tableHeaderRect
          ? {
              tableHeaderRect: {
                ...cell.body.tableHeaderRect,
                x: bodyLeft + cell.body.tableHeaderRect.x,
                y: bodyTop + cell.body.tableHeaderRect.y,
              },
            }
          : {}),
        ...(cell.body.columns
          ? {
              columns: cell.body.columns.map((colDef) => ({
                ...colDef,
                x: bodyLeft + colDef.x,
              })),
            }
          : {}),
        ...(cell.body.footerRect
          ? {
              footerRect: {
                ...cell.body.footerRect,
                x: bodyLeft + cell.body.footerRect.x,
                y: bodyTop + cell.body.footerRect.y,
              },
            }
          : {}),
        ...(cell.body.footerCells
          ? {
              footerCells: cell.body.footerCells.map((fc) => ({
                ...fc,
                x: bodyLeft + fc.x,
              })),
            }
          : {}),
        ...(cell.dropTarget ? { dropTarget: cell.dropTarget } : {}),
        parentId: colGroupId,
      })
    }

    const colDropTarget: GroupDropAssignment | undefined = colWritable
      ? {
          entityType: config.entityType,
          changes: [
            {
              key: config.colKey,
              value: col.key === 'Unset' ? null : col.key,
            },
          ],
          previewLabel: formatDropPreview([
            {
              key: config.colKey,
              value: col.key === 'Unset' ? null : col.key,
            },
          ]),
        }
      : undefined

    const colTop = originY - GROUP_HEADER_H + oy
    const colHeight = GROUP_HEADER_H + totalGridH
    const isDirty =
      isNonZeroPoint(offset) ||
      (itemStyle === 'free' &&
        hasFreeOffsets(options.freeNodeOffsets?.[colGroupId], colNodeIds))

    groups.push({
      id: colGroupId,
      kind: 'property',
      label: col.label,
      count: col.nodeIds.length,
      ...(col.aggregateText ? { summary: col.aggregateText } : {}),
      entityType: config.entityType,
      propertyKey: config.colKey,
      propertyValue: col.key === 'Unset' ? null : col.key,
      rect: { x: cx + ox, y: colTop, width: colW, height: colHeight },
      headerRect: { x: cx + ox, y: colTop, width: colW, height: GROUP_HEADER_H },
      itemStyle,
      isDirty,
      draggable: true,
      supportsItemStyle: true,
      nodeIds: colNodeIds,
      subGroups,
      ...(colDropTarget ? { dropTarget: colDropTarget } : {}),
    })

    cx += colW + 12
  }

  const gridRect: Rect = {
    x: originX,
    y: originY,
    width: Math.max(totalGridW, GROUP_MIN_WIDTH),
    height: Math.max(totalGridH, MATRIX_MIN_CELL_H),
  }

  const cardGridMeta: CardGridMeta = {
    entityType: config.entityType,
    colKey: config.colKey,
    rowKey: config.rowKey,
    rows: rowHeaders,
    rowHeaderX: originX - MATRIX_ROW_HEADER_W - 12,
    rowHeaderWidth: MATRIX_ROW_HEADER_W,
    gridRect,
    ...(data.grandTotalText ? { grandTotalText: data.grandTotalText } : {}),
  }

  const allRects: Rect[] = [
    ...groups.map((g) => g.rect),
    {
      x: cardGridMeta.rowHeaderX,
      y: originY - GROUP_HEADER_H,
      width: MATRIX_ROW_HEADER_W,
      height: GROUP_HEADER_H + totalGridH,
    },
  ]

  return {
    groups,
    positions,
    autoPositions,
    widthByNodeId,
    tableColumnsByNodeId,
    bounds: allRects.length ? boundsOf(allRects) : null,
    cardGridMeta,
  }
}

/**
 * Projects manual Freeform Frames using the exact same `GroupContainer` grammar.
 * Nodes inside a `free` frame stay at their canonical/local positions; switching
 * a frame to `list | grid | table` tidies its members non-destructively!
 */
export function computeFreeformFramesLayout(
  doc: MindMapDocument,
  frames: readonly ManualFrame[],
  options: GroupLayoutOptions,
  sizeOf: (node: MindMapNode) => Size,
): UnifiedGroupLayoutResult {
  const nodeById = new Map(doc.nodes.map((n) => [n.id, n]))
  const groups: GroupContainer[] = []
  const positions = new Map<string, Point>()
  const autoPositions = new Map<string, Point>()
  const widthByNodeId = new Map<string, number>()
  const tableColumnsByNodeId = new Map<string, GroupTableColumn[]>()

  for (const frame of frames) {
    const memberNodes = frame.nodeIds.flatMap((id) => nodeById.get(id) ?? [])
    const groupId = `frame:${frame.id}`
    const itemStyle =
      options.groupItemStyles?.[groupId] ?? frame.itemStyle ?? 'free'
    const offset = options.groupOffsets?.[groupId]
    const ox = offset?.x ?? 0
    const oy = offset?.y ?? 0

    const firstEntityType = memberNodes.every(
      (n) => isEntityNode(n) && n.type === memberNodes[0]?.type,
    )
      ? (memberNodes[0]?.type as EntityNodeType | undefined)
      : undefined

    if (itemStyle === 'free') {
      // Frame wraps the member nodes' freeform coordinates + group offset.
      const rects = memberNodes.map((n) => {
        const localOff = options.freeNodeOffsets?.[groupId]?.[n.id]
        const px = n.x + ox + (localOff?.x ?? 0)
        const py = n.y + oy + (localOff?.y ?? 0)
        positions.set(n.id, { x: px, y: py })
        autoPositions.set(n.id, { x: n.x + ox, y: n.y + oy })
        return { x: px, y: py, ...sizeOf(n) }
      })
      const contentBounds = rects.length
        ? boundsOf(rects)
        : { x: ox, y: oy, width: GROUP_MIN_WIDTH - GROUP_PAD * 2, height: 80 }
      const rect: Rect = {
        x: contentBounds.x - GROUP_PAD,
        y: contentBounds.y - GROUP_HEADER_H - GROUP_PAD,
        width: Math.max(GROUP_MIN_WIDTH, contentBounds.width + GROUP_PAD * 2),
        height: contentBounds.height + GROUP_HEADER_H + GROUP_PAD * 2,
      }
      groups.push({
        id: groupId,
        kind: 'frame',
        label: frame.label,
        count: memberNodes.length,
        ...(firstEntityType ? { entityType: firstEntityType } : {}),
        rect,
        headerRect: {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: GROUP_HEADER_H,
        },
        itemStyle: 'free',
        isDirty:
          isNonZeroPoint(offset) ||
          hasFreeOffsets(
            options.freeNodeOffsets?.[groupId],
            memberNodes.map((n) => n.id),
          ),
        draggable: true,
        supportsItemStyle: true,
        nodeIds: memberNodes.map((n) => n.id),
      })
      continue
    }

    const anchorX = memberNodes.length
      ? Math.min(...memberNodes.map((n) => n.x)) - GROUP_PAD
      : 0
    const anchorY = memberNodes.length
      ? Math.min(...memberNodes.map((n) => n.y)) - GROUP_HEADER_H - GROUP_PAD
      : 0

    const built = buildSingleGroupContainer({
      doc,
      id: groupId,
      kind: 'frame',
      label: frame.label,
      nodes: memberNodes,
      entityType: firstEntityType,
      itemStyle,
      subGroupBy: options.subGroupBy,
      sort: options.sort,
      sizeOf,
      groupOffset: offset,
      freeOffsets: options.freeNodeOffsets?.[groupId],
      originX: anchorX,
      originY: anchorY,
    })
    groups.push(built.group)
    for (const [nid, pt] of built.positions) positions.set(nid, pt)
    for (const [nid, pt] of built.autoPositions) autoPositions.set(nid, pt)
    for (const [nid, w] of built.widthByNodeId) widthByNodeId.set(nid, w)
    for (const [nid, cols] of built.tableColumnsByNodeId) {
      tableColumnsByNodeId.set(nid, cols)
    }
  }

  return {
    groups,
    positions,
    autoPositions,
    widthByNodeId,
    tableColumnsByNodeId,
    bounds: groups.length ? boundsOf(groups.map((g) => g.rect)) : null,
  }
}

/** Finds the deepest GroupContainer under `point` (preferring nested subGroups). */
export function findGroupAtPoint(
  groups: readonly GroupContainer[],
  point: Point,
): GroupContainer | null {
  for (let i = groups.length - 1; i >= 0; i -= 1) {
    const group = groups[i]
    if (!contains(group.rect, point)) continue
    if (group.subGroups?.length) {
      const nested = findGroupAtPoint(group.subGroups, point)
      if (nested) return nested
    }
    return group
  }
  return null
}

/** Finds the top-level GroupContainer that owns `nodeId`, if any. */
export function findOwnerGroup(
  groups: readonly GroupContainer[],
  nodeId: string,
): GroupContainer | null {
  for (const group of groups) {
    if (group.nodeIds.includes(nodeId)) return group
  }
  return null
}

/**
 * Finds the writable drop target Group under `point` for a set of dragged nodes.
 * Prefers nested sub-groups over outer groups and skips groups where none of the
 * dragged nodes match the target entityType.
 */
export function findDropTargetGroupAt(
  groups: readonly GroupContainer[],
  point: Point,
  draggedNodes: readonly MindMapNode[],
): GroupContainer | null {
  const hit = findGroupAtPoint(groups, point)
  if (!hit?.dropTarget) return null
  const { entityType } = hit.dropTarget
  if (
    entityType &&
    !draggedNodes.some((node) => node.type === entityType)
  ) {
    return null
  }
  return hit
}

/**
 * Computes floating 1-hop satellite cards for connected nodes that are NOT
 * currently visible in `baseVisibleIds`. Incoming neighbors stack cleanly to
 * the left of `anchorRect`, and outgoing neighbors stack to the right.
 */
export function computeFloatingSatellites(
  doc: MindMapDocument,
  anchorNodeId: string,
  anchorRect: Rect,
  baseVisibleIds: ReadonlySet<string>,
  sizeOf: (node: MindMapNode) => Size,
  hiddenEdgeLabels?: ReadonlySet<string>,
): FloatingSatellitesResult {
  const nodeById = new Map(doc.nodes.map((n) => [n.id, n]))
  const incomingVerbs = new Map<string, string | undefined>()
  const outgoingVerbs = new Map<string, string | undefined>()

  for (const edge of doc.edges) {
    if (hiddenEdgeLabels?.size && hiddenEdgeLabels.has(edge.label ?? '')) {
      continue
    }
    if (edge.to.nodeId === anchorNodeId && edge.from.nodeId !== anchorNodeId) {
      if (!baseVisibleIds.has(edge.from.nodeId) && !incomingVerbs.has(edge.from.nodeId)) {
        incomingVerbs.set(edge.from.nodeId, edge.label?.trim() || undefined)
      }
    } else if (
      edge.from.nodeId === anchorNodeId &&
      edge.to.nodeId !== anchorNodeId
    ) {
      if (!baseVisibleIds.has(edge.to.nodeId) && !outgoingVerbs.has(edge.to.nodeId)) {
        outgoingVerbs.set(edge.to.nodeId, edge.label?.trim() || undefined)
      }
    }
  }

  // Keep left/right rails disjoint: bidirectional unshown neighbors go on the left.
  for (const id of incomingVerbs.keys()) {
    outgoingVerbs.delete(id)
  }

  const sortNodes = (ids: Iterable<string>) =>
    [...ids]
      .flatMap((id) => nodeById.get(id) ?? [])
      .sort((a, b) =>
        a.type !== b.type
          ? a.type.localeCompare(b.type)
          : getNodeDisplayLabel(a).localeCompare(getNodeDisplayLabel(b)),
      )

  const incomingNodes = sortNodes(incomingVerbs.keys())
  const outgoingNodes = sortNodes(outgoingVerbs.keys())

  const satellites: FloatingSatellite[] = []
  const positions = new Map<string, Point>()

  const placeColumn = (
    nodes: readonly MindMapNode[],
    side: 'incoming' | 'outgoing',
    verbs: ReadonlyMap<string, string | undefined>,
  ) => {
    if (nodes.length === 0) return
    const sizes = nodes.map((n) => sizeOf(n))
    const totalH =
      sizes.reduce((sum, s) => sum + s.height, 0) +
      Math.max(0, nodes.length - 1) * SATELLITE_STACK_GAP
    let cursorY = anchorRect.y + anchorRect.height / 2 - totalH / 2
    nodes.forEach((node, idx) => {
      const size = sizes[idx]
      const x =
        side === 'incoming'
          ? anchorRect.x - size.width - SATELLITE_GAP
          : anchorRect.x + anchorRect.width + SATELLITE_GAP
      const position: Point = { x, y: cursorY }
      positions.set(node.id, position)
      satellites.push({
        node,
        position,
        role: side,
        verb: verbs.get(node.id),
      })
      cursorY += size.height + SATELLITE_STACK_GAP
    })
  }

  placeColumn(incomingNodes, 'incoming', incomingVerbs)
  placeColumn(outgoingNodes, 'outgoing', outgoingVerbs)

  return { satellites, positions }
}
