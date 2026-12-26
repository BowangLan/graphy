import type { Point, Rect, Size } from '../../geometry'
import { boundsOf } from '../../graph/geometry'
import { getNodeRect, type HeightOf } from '../../graph/layout'
import {
  computeCardGridGroupsLayout,
  computeCompareLayout,
  computeCorralLayout,
  computeEntityTypeGroupsLayout,
  computeFreeformFramesLayout,
  computeGravityLayout,
  computePathRibbonPositions,
  computePivotMatrixLayout,
  computePropertyGroupsLayout,
  GROUP_SHEET_ROW_HEIGHT,
  type AxisGeometry,
  type CardGridMeta,
  type CompareGeometry,
  type CorralGeometry,
  type GravityGeometry,
  type GroupContainer,
  type GroupLayoutOptions,
  type PivotGeometry,
  type PivotMatrixConfig,
  type RibbonGeometry,
  type SheetColumnHeader,
} from '../../graph/layouts'
import { computeAnchoredFocusPositions } from '../../graph/layouts/focus'
import { groupByEntityType } from '../../graph/layouts/shared'
import {
  isEntityNodeType,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapNode,
  type NodeType,
} from '../../graph/model'
import { getEntityTypeConfig, getNodeSpec } from '../../graph/node-types'
import { computeArrangePositions } from '../../graph/operations/arrange'
import { placeNodes } from '../../graph/placement'
import {
  evaluateQuery,
  findAllSimplePaths,
  getMultiHopNeighborhood,
  traceDirectional,
  type GraphPath,
  type HygieneReport,
} from '../../graph/queries'
import type { SheetRowColumn } from '../nodes/entity/types'
import type {
  AxisExploreMode,
  CompareExploreMode,
  CorralExploreMode,
  ExploreMode,
  GraphViewConfig,
  GravityExploreMode,
  PivotExploreMode,
  RibbonExploreMode,
  SheetExploreMode,
  ViewGroupingState,
} from '../state/explore'
import { SHEET_ROW_HEIGHT } from './graph-columns'

const COMPARE_CARD_WIDTH = 248
const PIVOT_COL_TILE_WIDTH = 148
const COLLAPSED_HEADER_HEIGHT = 42
const COLLAPSED_HEADER_GAP = 12

type SheetSort = ReadonlyMap<EntityNodeType, { key: string; dir: 'asc' | 'desc' }>

/**
 * Where a view or inspection shows nodes, and what it draws around them. Nodes
 * without a position aren't part of it. Never written to the map.
 */
export type StageLayout = {
  positions: ReadonlyMap<string, Point>
  /** Auto-aligned node positions prior to group-local `freeNodeOffsets`. */
  groupAutoPositions?: ReadonlyMap<string, Point>
  /** What the camera should show, or null when there's nothing to frame. */
  frameBounds: Rect | null
  /** Widths of nodes that aren't shown at their usual width. */
  widthByNodeId?: ReadonlyMap<string, number>
  /** Unified Group containers rendered by the single world-chrome container renderer. */
  groups?: readonly GroupContainer[]
  /** Per-node table columns (supports Table item style inside any Group in any view). */
  sheetColumnsByNodeId?: ReadonlyMap<string, SheetRowColumn[]>
  /** Optional 2D Card-Grid row header & grand-total metadata. */
  cardGridMeta?: CardGridMeta
  /** Optional timeline ruler metadata for chronological Property groups. */
  timelineMeta?: { propertyKey: string }
  sheetHeaders?: SheetColumnHeader[]
  /** Columns of the types shown as table rows. */
  sheetColumns?: ReadonlyMap<NodeType, SheetRowColumn[]>
  sheetSortBy?: SheetSort
  /** Rows that don't match the table's filter, but stay in it. */
  sheetFilteredOutIds?: ReadonlySet<string>
  axisGeometry?: AxisGeometry
  timelineArcNodeIds?: ReadonlySet<string>
  gravityGeometry?: GravityGeometry
  gravityMatchIds?: ReadonlySet<string>
  compareGeometry?: CompareGeometry
  pivotGeometry?: PivotGeometry
  ribbonGeometry?: RibbonGeometry
  corralGeometry?: CorralGeometry
}

type SizeOf = (node: MindMapNode) => Size

/** Node sizes as cards, before a layout changes any of them. */
export const createCardSizeOf =
  ({ entityTypes }: MindMapDocument, heightOf: HeightOf): SizeOf =>
  (node) => {
    const { size } = getNodeSpec(node.type, entityTypes)
    return { width: size.width, height: heightOf(node.id) ?? size.height }
  }

/**
 * Computes collapsed `TYPE · COUNT [Unfold Sheet]` headers positioned directly
 * above entity columns when the map is currently laid out in vertical columns.
 */
export function computeNeutralColumnHeaders(
  doc: MindMapDocument,
  sizeOf: (node: MindMapNode) => Size,
): SheetColumnHeader[] {
  const groups = groupByEntityType(doc.nodes, doc.entityTypes)
  const headers: SheetColumnHeader[] = []
  const intervals: Array<{ minX: number; maxX: number }> = []

  for (const group of groups) {
    const first = group[0]
    if (!first || !isEntityNodeType(first.type)) continue
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxW = 232
    for (const node of group) {
      if (node.x < minX) minX = node.x
      if (node.x > maxX) maxX = node.x
      if (node.y < minY) minY = node.y
      const w = sizeOf(node).width
      if (w > maxW) maxW = w
    }
    // Only show column headers when same-type nodes are vertically aligned in a column.
    if (group.length >= 2 && maxX - minX > 48) return []
    const colInterval = { minX, maxX: minX + maxW }
    for (const other of intervals) {
      if (colInterval.minX < other.maxX - 12 && other.minX < colInterval.maxX - 12) {
        return []
      }
    }
    intervals.push(colInterval)

    const label =
      getEntityTypeConfig(doc.entityTypes, first.type)?.label ??
      first.type.replace(/^entity:/, '')
    headers.push({
      entityType: first.type,
      label,
      count: group.length,
      rect: {
        x: minX,
        y: minY - COLLAPSED_HEADER_HEIGHT - COLLAPSED_HEADER_GAP,
        width: maxW,
        height: COLLAPSED_HEADER_HEIGHT,
      },
      isUnfolded: false,
    })
  }

  return headers
}

/**
 * Reorders non-sheet columns vertically by barycenter of connected sheet rows
 * when Sheet `alignNeighbors` is enabled.
 */
function alignSheetNeighbors(
  doc: MindMapDocument,
  sheetEntityType: EntityNodeType,
  positions: Map<string, Point>,
  sizeOf: (node: MindMapNode) => Size,
) {
  const sheetIds = new Set<string>()
  for (const node of doc.nodes) {
    if (node.type === sheetEntityType) sheetIds.add(node.id)
  }

  const neighborTargets = new Map<string, number[]>()
  const addLink = (neighborId: string, sheetId: string) => {
    const pos = positions.get(sheetId)
    if (!pos) return
    let list = neighborTargets.get(neighborId)
    if (!list) {
      list = []
      neighborTargets.set(neighborId, list)
    }
    list.push(pos.y)
  }

  for (const edge of doc.edges) {
    const fromSheet = sheetIds.has(edge.from.nodeId)
    const toSheet = sheetIds.has(edge.to.nodeId)
    if (fromSheet && !toSheet) addLink(edge.to.nodeId, edge.from.nodeId)
    else if (toSheet && !fromSheet) addLink(edge.from.nodeId, edge.to.nodeId)
  }

  const groups = groupByEntityType(doc.nodes, doc.entityTypes)
  for (const group of groups) {
    const first = group[0]
    if (!first || first.type === sheetEntityType) continue
    const hasLinked = group.some((n) => neighborTargets.has(n.id))
    if (!hasLinked) continue

    const colX = positions.get(first.id)?.x ?? first.x
    const ranked = [...group].sort((a, b) => {
      const ya = neighborTargets.get(a.id)
      const yb = neighborTargets.get(b.id)
      const ba = ya ? ya.reduce((s, v) => s + v, 0) / ya.length : Infinity
      const bb = yb ? yb.reduce((s, v) => s + v, 0) / yb.length : Infinity
      if (ba !== bb) return ba - bb
      return (positions.get(a.id)?.y ?? a.y) - (positions.get(b.id)?.y ?? b.y)
    })

    const totalH =
      ranked.reduce((sum, n) => sum + sizeOf(n).height, 0) +
      Math.max(0, ranked.length - 1) * 16
    let y = -totalH / 2
    for (const node of ranked) {
      positions.set(node.id, { x: colX, y })
      y += sizeOf(node).height + 16
    }
  }
}

/** Synthesizes ordered `GraphPath` chains from a directional trace for ribbon unrolling. */
function buildTracePaths(
  doc: MindMapDocument,
  seedIds: readonly string[],
  hopByNodeId: ReadonlyMap<string, number>,
  edgeIds: ReadonlySet<string>,
  direction: 'upstream' | 'downstream' | 'both',
): GraphPath[] {
  const validSeeds = seedIds.filter((id) => hopByNodeId.has(id))
  if (validSeeds.length === 0) return []

  const parentByNode = new Map<string, { prevId: string; edgeId: string }>()
  for (const edge of doc.edges) {
    if (!edgeIds.has(edge.id)) continue
    const fromHop = hopByNodeId.get(edge.from.nodeId)
    const toHop = hopByNodeId.get(edge.to.nodeId)
    if (fromHop === undefined || toHop === undefined) continue
    if (direction === 'upstream') {
      if (fromHop === toHop + 1 && !parentByNode.has(edge.from.nodeId)) {
        parentByNode.set(edge.from.nodeId, {
          prevId: edge.to.nodeId,
          edgeId: edge.id,
        })
      }
    } else if (toHop === fromHop + 1 && !parentByNode.has(edge.to.nodeId)) {
      parentByNode.set(edge.to.nodeId, {
        prevId: edge.from.nodeId,
        edgeId: edge.id,
      })
    } else if (
      direction === 'both' &&
      fromHop === toHop + 1 &&
      !parentByNode.has(edge.from.nodeId)
    ) {
      parentByNode.set(edge.from.nodeId, {
        prevId: edge.to.nodeId,
        edgeId: edge.id,
      })
    }
  }

  const paths: GraphPath[] = []
  const orderedNodes = [...hopByNodeId.entries()].sort((a, b) => b[1] - a[1])
  for (const [nodeId] of orderedNodes) {
    const chain: string[] = [nodeId]
    const chainEdges: string[] = []
    let cursor = nodeId
    const guard = new Set<string>([nodeId])
    while (parentByNode.has(cursor)) {
      const step = parentByNode.get(cursor)!
      if (guard.has(step.prevId)) break
      guard.add(step.prevId)
      chainEdges.push(step.edgeId)
      chain.push(step.prevId)
      cursor = step.prevId
    }
    chain.reverse()
    chainEdges.reverse()
    paths.push({ nodeIds: chain, edgeIds: chainEdges })
  }

  return paths.length > 0 ? paths : [{ nodeIds: validSeeds, edgeIds: [] }]
}

function toSheetRowColumnsMap(
  tableColumnsByNodeId: ReadonlyMap<
    string,
    {
      key: string
      label: string
      width: number
      isRollup?: boolean
      rollupSpec?: SheetRowColumn['rollupSpec']
    }[]
  >,
): Map<string, SheetRowColumn[]> {
  const result = new Map<string, SheetRowColumn[]>()
  for (const [nodeId, cols] of tableColumnsByNodeId) {
    result.set(
      nodeId,
      cols.map(({ key, label, width, isRollup, rollupSpec }) => ({
        key,
        label,
        width,
        ...(isRollup ? { isRollup: true } : {}),
        ...(rollupSpec ? { rollupSpec } : {}),
      })),
    )
  }
  return result
}

function groupsToCompatSheetHeaders(
  groups: readonly GroupContainer[],
): SheetColumnHeader[] {
  const headers: SheetColumnHeader[] = []
  for (const group of groups) {
    if (!group.entityType) continue
    headers.push({
      entityType: group.entityType,
      label: group.label,
      count: group.count,
      rect: group.tableHeaderRect ?? group.headerRect,
      isUnfolded: group.itemStyle === 'table',
      ...(group.columns ? { columns: group.columns } : {}),
      ...(group.footerRect ? { footerRect: group.footerRect } : {}),
      ...(group.footerCells ? { footerCells: group.footerCells } : {}),
      ...(group.subGroups
        ? {
            bands: group.subGroups.map((sub) => ({
              label: sub.label,
              value: sub.propertyValue ?? null,
              rect: sub.rect,
              count: sub.count,
              ...(sub.summary ? { aggregateText: sub.summary } : {}),
            })),
          }
        : {}),
    })
  }
  return headers
}

function buildGroupLayoutOptions(
  grouping: ViewGroupingState | undefined,
  extra?: Partial<GroupLayoutOptions>,
): GroupLayoutOptions {
  return {
    defaultItemStyle: extra?.defaultItemStyle ?? grouping?.defaultItemStyle,
    groupItemStyles: extra?.groupItemStyles ?? grouping?.groupItemStyles,
    subGroupBy:
      extra?.subGroupBy !== undefined ? extra.subGroupBy : grouping?.subGroupBy,
    subGroupByType: extra?.subGroupByType,
    sortByType: extra?.sortByType,
    sort: extra?.sort !== undefined ? extra.sort : grouping?.sort,
    groupOffsets: grouping?.groupOffsets,
    freeNodeOffsets: grouping?.freeNodeOffsets,
    rollupsByType: extra?.rollupsByType,
  }
}

/** Manual Freeform Frames overlay on a Freeform Graph view. */
export function computeFreeformFramesStage(
  doc: MindMapDocument,
  grouping: ViewGroupingState,
  heightOf: HeightOf,
): StageLayout | null {
  if (!grouping.frames?.length) return null
  const cardSizeOf = createCardSizeOf(doc, heightOf)
  const res = computeFreeformFramesLayout(
    doc,
    grouping.frames,
    buildGroupLayoutOptions(grouping),
    (node) => {
      const base = cardSizeOf(node)
      return base
    },
  )
  const positions = new Map<string, Point>()
  for (const node of doc.nodes) {
    positions.set(node.id, res.positions.get(node.id) ?? { x: node.x, y: node.y })
  }
  return {
    positions,
    groupAutoPositions: res.autoPositions,
    frameBounds: res.bounds,
    groups: res.groups,
    widthByNodeId: res.widthByNodeId,
    sheetColumnsByNodeId: toSheetRowColumnsMap(res.tableColumnsByNodeId),
  }
}

/** The Graph view as unified Entity-Type, Property, or 2D Grid groups. */
export function computeHomeLayout(
  doc: MindMapDocument,
  spec: GraphViewConfig,
  heightOf: HeightOf,
  grouping?: ViewGroupingState,
): StageLayout {
  const cardSizeOf = createCardSizeOf(doc, heightOf)

  if (spec.groupingMode?.kind === 'property') {
    const mode = spec.groupingMode
    return computePropertyStage(
      doc,
      {
        entityType: mode.entityType,
        propertyKey: mode.propertyKey,
        isTimeline: mode.isTimeline,
      },
      cardSizeOf,
      grouping,
    )
  }

  if (spec.groupingMode?.kind === '2d-grid') {
    const mode = spec.groupingMode
    return computeCardGridStage(
      doc,
      {
        entityType: mode.entityType,
        colKey: mode.colKey,
        rowKey: mode.rowKey,
      },
      cardSizeOf,
      grouping,
    )
  }

  const groupItemStyles: Partial<Record<string, 'list' | 'grid' | 'table' | 'free'>> = {
    ...grouping?.groupItemStyles,
  }
  const subGroupByType = new Map<EntityNodeType, string | null>()
  const sortByType = new Map<EntityNodeType, { key: string; dir: 'asc' | 'desc' }>()

  for (const { type, defaultGroupBy } of doc.entityTypes ?? []) {
    const column = spec.columns?.[type]
    const groupId = `type:${type}`
    if (column?.view && !groupItemStyles[groupId]) {
      groupItemStyles[groupId] = column.view
    }
    if (column?.sort) {
      sortByType.set(type, column.sort)
    }
    const resolvedSub =
      column?.groupBy !== undefined
        ? column.groupBy
        : grouping?.subGroupBy !== undefined
          ? grouping.subGroupBy
          : (defaultGroupBy ?? null)
    if (resolvedSub !== undefined) {
      subGroupByType.set(type, resolvedSub)
    }
  }

  const res = computeEntityTypeGroupsLayout(
    doc,
    buildGroupLayoutOptions(grouping, {
      groupItemStyles,
      subGroupByType,
      sortByType,
    }),
    (node) => {
      const size = cardSizeOf(node)
      const groupId = `type:${node.type}`
      const style =
        groupItemStyles[groupId] ?? grouping?.defaultItemStyle ?? 'list'
      return style === 'table'
        ? { ...size, height: GROUP_SHEET_ROW_HEIGHT }
        : size
    },
  )

  const sheetColumnsByNodeId = toSheetRowColumnsMap(res.tableColumnsByNodeId)
  const sheetHeaders = groupsToCompatSheetHeaders(res.groups)
  const sheetColumns = new Map<NodeType, SheetRowColumn[]>()
  for (const group of res.groups) {
    if (group.entityType && group.itemStyle === 'table' && group.columns) {
      sheetColumns.set(
        group.entityType,
        group.columns.map(({ key, label, width, isRollup, rollupSpec }) => ({
          key,
          label,
          width,
          ...(isRollup ? { isRollup: true } : {}),
          ...(rollupSpec ? { rollupSpec } : {}),
        })),
      )
    }
  }

  return {
    positions: res.positions,
    groupAutoPositions: res.autoPositions,
    frameBounds: res.bounds,
    groups: res.groups,
    widthByNodeId: res.widthByNodeId,
    sheetColumnsByNodeId,
    sheetHeaders,
    sheetColumns,
    sheetSortBy: sortByType,
  }
}

/** The Graph view as a cloud, without changing the user's arrangement. */
export function computeCloudLayout(
  doc: MindMapDocument,
  heightOf: HeightOf,
): StageLayout {
  const positions = computeArrangePositions(doc, 'cloud', heightOf)
  const rects = placeNodes(doc.nodes, positions).map((node) =>
    getNodeRect(node, heightOf),
  )
  return { positions, frameBounds: rects.length ? boundsOf(rects) : null }
}

/** The focused node in place, with its neighbors around it. */
export function computeFocusLayout(
  doc: MindMapDocument,
  focusNode: MindMapNode,
  heightOf: HeightOf,
): StageLayout {
  const sizeOf = createCardSizeOf(doc, heightOf)
  const positions = computeAnchoredFocusPositions(doc, focusNode, sizeOf)
  const rects = doc.nodes.flatMap((node) => {
    const point = positions.get(node.id)
    return point ? [{ ...point, ...sizeOf(node) }] : []
  })
  return { positions, frameBounds: rects.length ? boundsOf(rects) : null }
}

function computeSheetLayout(
  doc: MindMapDocument,
  mode: SheetExploreMode,
  cardSizeOf: SizeOf,
  grouping?: ViewGroupingState,
): StageLayout {
  const { entityType, rollups } = mode
  const groupId = `type:${entityType}`
  const effectiveStyle =
    grouping?.groupItemStyles?.[groupId] ??
    grouping?.defaultItemStyle ??
    'table'
  const effectiveGroupBy =
    mode.groupBy ?? grouping?.subGroupBy ?? null
  const effectiveSort = mode.sortKey
    ? { key: mode.sortKey, dir: mode.sortDir }
    : (grouping?.sort ?? null)

  const sizeOf: SizeOf = (node) => {
    const size = cardSizeOf(node)
    return node.type === entityType && effectiveStyle === 'table'
      ? { ...size, height: SHEET_ROW_HEIGHT }
      : size
  }

  let sheetFilteredOutIds: Set<string> | undefined
  let rows = doc
  if (mode.filterQuery.trim()) {
    const { matchedIds } = evaluateQuery(doc, mode.filterQuery)
    const nonMatches = new Set(
      doc.nodes
        .filter(({ id, type }) => type === entityType && !matchedIds.has(id))
        .map(({ id }) => id),
    )
    if (mode.compactMatches) {
      rows = { ...doc, nodes: doc.nodes.filter(({ id }) => !nonMatches.has(id)) }
    } else {
      sheetFilteredOutIds = nonMatches
    }
  }

  const sheetSortBy: SheetSort | undefined = effectiveSort
    ? new Map([[entityType, effectiveSort]])
    : undefined

  const res = computeEntityTypeGroupsLayout(
    rows,
    {
      ...buildGroupLayoutOptions(grouping, {
        defaultItemStyle: effectiveStyle,
        subGroupBy: effectiveGroupBy,
        sort: effectiveSort,
        rollupsByType: rollups.length
          ? new Map([[entityType, rollups]])
          : undefined,
      }),
      onlyEntityType: entityType,
    },
    sizeOf,
  )

  if (mode.alignNeighbors) {
    alignSheetNeighbors(rows, entityType, res.positions, sizeOf)
  }

  const sheetColumnsByNodeId = toSheetRowColumnsMap(res.tableColumnsByNodeId)
  const sheetHeaders = groupsToCompatSheetHeaders(res.groups)
  const sheetColumns = new Map<NodeType, SheetRowColumn[]>()
  const primaryGroup = res.groups[0]
  if (primaryGroup?.columns && primaryGroup.itemStyle === 'table') {
    sheetColumns.set(
      entityType,
      primaryGroup.columns.map(({ key, label, width, isRollup, rollupSpec }) => ({
        key,
        label,
        width,
        ...(isRollup ? { isRollup: true } : {}),
        ...(rollupSpec ? { rollupSpec } : {}),
      })),
    )
  }

  return {
    positions: res.positions,
    groupAutoPositions: res.autoPositions,
    frameBounds: res.bounds,
    groups: res.groups,
    widthByNodeId: res.widthByNodeId,
    sheetColumnsByNodeId,
    sheetHeaders,
    sheetColumns,
    sheetSortBy,
    sheetFilteredOutIds,
  }
}

function computePropertyStage(
  doc: MindMapDocument,
  config: {
    entityType?: EntityNodeType
    propertyKey: string
    isTimeline?: boolean
  },
  cardSizeOf: SizeOf,
  grouping?: ViewGroupingState,
): StageLayout {
  const res = computePropertyGroupsLayout(
    doc,
    config,
    buildGroupLayoutOptions(grouping),
    (node) => {
      const size = cardSizeOf(node)
      return size
    },
  )

  const sheetColumnsByNodeId = toSheetRowColumnsMap(res.tableColumnsByNodeId)
  const axisGeometry: AxisGeometry | undefined = config.entityType
    ? {
        entityType: config.entityType,
        propertyKey: config.propertyKey,
        isTimeline: res.isTimeline,
        lanes: res.groups.map((group) => ({
          key: group.label,
          label: group.label,
          value: group.propertyValue ?? null,
          rect: group.rect,
          nodeIds: group.nodeIds,
          count: group.count,
          ...(group.summary ? { rollupText: group.summary } : {}),
        })),
        stageBounds: res.bounds ?? { x: -160, y: -120, width: 320, height: 240 },
      }
    : undefined

  const frameBounds = res.bounds
    ? res.isTimeline
      ? {
          ...res.bounds,
          y: res.bounds.y - 36,
          height: res.bounds.height + 36,
        }
      : res.bounds
    : null

  return {
    positions: res.positions,
    groupAutoPositions: res.autoPositions,
    frameBounds,
    groups: res.groups,
    widthByNodeId: res.widthByNodeId,
    sheetColumnsByNodeId,
    axisGeometry,
    ...(res.isTimeline
      ? {
          timelineMeta: { propertyKey: config.propertyKey },
          timelineArcNodeIds: new Set(
            res.groups.flatMap((group) => group.nodeIds),
          ),
        }
      : {}),
  }
}

function computeAxisStage(
  doc: MindMapDocument,
  { entityType, propertyKey, isTimeline }: AxisExploreMode,
  sizeOf: SizeOf,
  grouping?: ViewGroupingState,
): StageLayout {
  return computePropertyStage(
    doc,
    { entityType, propertyKey, isTimeline },
    sizeOf,
    grouping,
  )
}

function computeCardGridStage(
  doc: MindMapDocument,
  config: {
    entityType: EntityNodeType
    colKey: string
    rowKey: string
  },
  cardSizeOf: SizeOf,
  grouping?: ViewGroupingState,
): StageLayout {
  const res = computeCardGridGroupsLayout(
    doc,
    config,
    buildGroupLayoutOptions(grouping),
    cardSizeOf,
  )
  const meta = res.cardGridMeta!
  const pivotGeometry: PivotGeometry = {
    mode: 'card-grid',
    cols: res.groups.map((group) => ({
      key: group.label,
      label: group.label,
      x: group.rect.x,
      width: group.rect.width,
      ...(group.summary ? { totalText: group.summary } : {}),
    })),
    rows: meta.rows.map((row) => ({
      key: row.key,
      label: row.label,
      y: row.y,
      height: row.height,
      ...(row.totalText ? { totalText: row.totalText } : {}),
    })),
    gridRect: meta.gridRect,
    ...(meta.grandTotalText ? { grandTotalText: meta.grandTotalText } : {}),
    cells: new Map(),
    activeIds: new Set(res.positions.keys()),
  }

  return {
    positions: res.positions,
    groupAutoPositions: res.autoPositions,
    frameBounds: res.bounds,
    groups: res.groups,
    cardGridMeta: meta,
    widthByNodeId: res.widthByNodeId,
    sheetColumnsByNodeId: toSheetRowColumnsMap(res.tableColumnsByNodeId),
    pivotGeometry,
  }
}

function getPivotConfig(mode: PivotExploreMode): PivotMatrixConfig | null {
  const { entityType, colKey, rowKey, rowType, colType, maxHops = 1 } = mode
  if (mode.mode === 'card-grid') {
    return entityType && colKey && rowKey
      ? { mode: 'card-grid', entityType, colKey, rowKey }
      : null
  }
  return rowType && colType
    ? { mode: 'relation-matrix', rowType, colType, maxHops }
    : null
}

function computePivotStage(
  doc: MindMapDocument,
  mode: PivotExploreMode,
  cardSizeOf: SizeOf,
  grouping?: ViewGroupingState,
): StageLayout | null {
  const config = getPivotConfig(mode)
  if (!config) return null
  if (config.mode === 'card-grid') {
    return computeCardGridStage(doc, config, cardSizeOf, grouping)
  }
  const tileType = config.colType
  const { positions, geometry } = computePivotMatrixLayout(
    doc,
    config,
    (node) => {
      const size = cardSizeOf(node)
      return node.type === tileType
        ? { width: PIVOT_COL_TILE_WIDTH, height: Math.max(size.height, 44) }
        : size
    },
  )
  const { gridRect } = geometry
  const padLeft = 260
  const padTop = 90
  return {
    positions,
    frameBounds: {
      x: gridRect.x - padLeft,
      y: gridRect.y - padTop,
      width: gridRect.width + padLeft + 24,
      height: gridRect.height + padTop + 24,
    },
    widthByNodeId: new Map(
      doc.nodes
        .filter(({ type }) => type === tileType)
        .map(({ id }) => [id, PIVOT_COL_TILE_WIDTH]),
    ),
    pivotGeometry: geometry,
  }
}

/** Table, Board, Timeline and Matrix. Null when the view isn't set up yet. */
export function computeViewLayout(
  doc: MindMapDocument,
  mode: SheetExploreMode | AxisExploreMode | PivotExploreMode,
  heightOf: HeightOf,
  grouping?: ViewGroupingState,
): StageLayout | null {
  const sizeOf = createCardSizeOf(doc, heightOf)
  switch (mode.kind) {
    case 'sheet':
      return computeSheetLayout(doc, mode, sizeOf, grouping)
    case 'axis':
      return computeAxisStage(doc, mode, sizeOf, grouping)
    case 'pivot':
      return computePivotStage(doc, mode, sizeOf, grouping)
  }
}

/** Inspections that move nodes, except the ribbon. */
export function computeInspectionLayout(
  doc: MindMapDocument,
  mode: GravityExploreMode | CompareExploreMode | CorralExploreMode,
  heightOf: HeightOf,
  /** From the whole map, as links to filtered-out nodes aren't broken. */
  hygiene?: HygieneReport,
): StageLayout {
  const cardSizeOf = createCardSizeOf(doc, heightOf)
  switch (mode.kind) {
    case 'gravity': {
      const { query, hopDepth, direction, pinnedIds, excludedIds } = mode
      const { matchedIds } = evaluateQuery(doc, query)
      const { positions, geometry } = computeGravityLayout(
        doc,
        {
          matchIds: matchedIds,
          hopDepth,
          direction,
          pinnedIds,
          excludedIds,
          queryLabel: query,
        },
        cardSizeOf,
      )
      return {
        positions,
        frameBounds: geometry.frameRect,
        gravityGeometry: geometry,
        gravityMatchIds: matchedIds,
      }
    }
    case 'compare': {
      const compared = new Set(mode.nodeIds)
      const { positions, geometry } = computeCompareLayout(
        doc,
        mode.nodeIds,
        mode.depth,
        (node) => {
          const size = cardSizeOf(node)
          return compared.has(node.id)
            ? { width: COMPARE_CARD_WIDTH, height: Math.max(size.height, 92) }
            : size
        },
      )
      return {
        positions,
        frameBounds: boundsOf([
          geometry.topRowRect,
          ...(geometry.sharedRect ? [geometry.sharedRect] : []),
          ...geometry.uniqueRects.map(({ rect }) => rect),
        ]),
        widthByNodeId: new Map(
          mode.nodeIds.map((id) => [id, COMPARE_CARD_WIDTH]),
        ),
        compareGeometry: geometry,
      }
    }
    case 'corral': {
      const { positions, geometry } = computeCorralLayout(
        doc,
        mode.tab,
        cardSizeOf,
        hygiene,
      )
      return {
        positions,
        frameBounds: geometry.zones.length
          ? boundsOf(geometry.zones.map(({ rect }) => rect))
          : null,
        corralGeometry: geometry,
      }
    }
  }
}

export type RibbonMembers = {
  nodeIds: ReadonlySet<string>
  edgeIds: ReadonlySet<string>
  paths: readonly GraphPath[]
}

/** What Trace or Paths found, whether or not it's unrolled. */
export function computeRibbonMembers(
  doc: MindMapDocument,
  mode: RibbonExploreMode,
): RibbonMembers {
  let activePaths: GraphPath[] = []
  const nodeIds = new Set<string>(mode.seedIds)
  const edgeIds = new Set<string>()

  if (mode.mode === 'paths' && mode.seedIds.length >= 2) {
    const allPaths = findAllSimplePaths(
      doc,
      mode.seedIds[0],
      mode.seedIds[1],
      { maxHops: mode.maxHops, directed: mode.directed },
    )
    if (allPaths.length > 0) {
      activePaths = mode.showAllPaths
        ? allPaths
        : [allPaths[Math.min(mode.activePathIndex, allPaths.length - 1)]]
    }
    for (const p of activePaths) {
      for (const nid of p.nodeIds) nodeIds.add(nid)
      for (const eid of p.edgeIds) edgeIds.add(eid)
    }
  } else if (mode.mode === 'trace' && mode.seedIds.length >= 1) {
    const traceRes =
      mode.direction === 'upstream' ||
      mode.direction === 'downstream'
        ? Number.isFinite(mode.maxHops)
          ? getMultiHopNeighborhood(
              doc,
              mode.seedIds,
              mode.maxHops,
              mode.direction === 'upstream' ? 'in' : 'out',
            )
          : traceDirectional(
              doc,
              mode.seedIds[0],
              mode.direction,
            )
        : getMultiHopNeighborhood(
            doc,
            mode.seedIds,
            mode.maxHops,
            'both',
          )
    for (const nid of traceRes.nodeIds) nodeIds.add(nid)
    for (const eid of traceRes.edgeIds) edgeIds.add(eid)
    activePaths = buildTracePaths(
      doc,
      mode.seedIds,
      traceRes.hopByNodeId,
      traceRes.edgeIds,
      mode.direction,
    )
  }

  // Include any ribbon nodes expanded via `+N` triggers.
  if (mode.extraNodeIds.size > 0) {
    for (const extraId of mode.extraNodeIds) {
      nodeIds.add(extraId)
    }
    for (const edge of doc.edges) {
      if (nodeIds.has(edge.from.nodeId) && nodeIds.has(edge.to.nodeId)) {
        edgeIds.add(edge.id)
      }
    }
    if (mode.isUnrolled && activePaths.length > 0) {
      const inPaths = new Set(activePaths.flatMap((p) => p.nodeIds))
      const extras: GraphPath[] = []
      for (const extraId of mode.extraNodeIds) {
        if (inPaths.has(extraId)) continue
        const hostEdge = doc.edges.find(
          (e) =>
            (e.from.nodeId === extraId && inPaths.has(e.to.nodeId)) ||
            (e.to.nodeId === extraId && inPaths.has(e.from.nodeId)),
        )
        if (!hostEdge) continue
        const hostId =
          hostEdge.from.nodeId === extraId
            ? hostEdge.to.nodeId
            : hostEdge.from.nodeId
        const hostPath = activePaths.find((p) => p.nodeIds.includes(hostId))
        if (!hostPath) continue
        const idx = hostPath.nodeIds.indexOf(hostId)
        extras.push({
          nodeIds: [...hostPath.nodeIds.slice(0, idx + 1), extraId],
          edgeIds: [...hostPath.edgeIds.slice(0, idx), hostEdge.id],
        })
      }
      if (extras.length > 0) {
        activePaths = [...activePaths, ...extras]
      }
    }
  }
  return { nodeIds, edgeIds, paths: activePaths }
}

/**
 * The paths unrolled into a corridor, around where `placedDoc` has the seeds.
 * Null when there are no paths to unroll.
 */
export function computeRibbonLayout(
  placedDoc: MindMapDocument,
  { seedIds }: RibbonExploreMode,
  { paths }: RibbonMembers,
  heightOf: HeightOf,
): StageLayout | null {
  const seeds = placedDoc.nodes.filter(({ id }) => seedIds.includes(id))
  if (!paths.length || !seeds.length) return null
  const { positions, geometry } = computePathRibbonPositions(
    placedDoc,
    [...paths],
    {
      x: seeds.reduce((sum, { x }) => sum + x, 0) / seeds.length,
      y: seeds.reduce((sum, { y }) => sum + y, 0) / seeds.length,
    },
    createCardSizeOf(placedDoc, heightOf),
  )
  const first = geometry.columns[0]
  const last = geometry.columns.at(-1)
  if (!first || !last) return null
  return {
    positions,
    frameBounds: {
      x: first.x - 24,
      y: geometry.corridorTop - 44,
      width: last.x + last.width - first.x + 48,
      height: geometry.corridorBottom - geometry.corridorTop + 72,
    },
    ribbonGeometry: geometry,
  }
}

/** Identifies what a mode shows. The camera frames it again when this changes. */
export function serializeModeKey(mode: NonNullable<ExploreMode>): string {
  switch (mode.kind) {
    case 'sheet':
      return [
        'sheet',
        mode.entityType,
        mode.sortKey ?? '',
        mode.sortDir,
        mode.groupBy ?? '',
        String(mode.alignNeighbors),
        mode.filterQuery,
        String(mode.compactMatches),
        mode.rollups.map((r) => r.id).join(','),
      ].join('|')
    case 'axis':
      return `axis|${mode.entityType}|${mode.propertyKey}|${mode.isTimeline}`
    case 'gravity':
      return [
        'gravity',
        mode.query,
        mode.hopDepth,
        mode.direction,
        [...mode.pinnedIds].sort().join(','),
        [...mode.excludedIds].sort().join(','),
      ].join('|')
    case 'compare':
      return `compare|${mode.nodeIds.join(',')}|${mode.depth}`
    case 'pivot':
      return `pivot|${mode.mode}|${mode.entityType ?? ''}|${mode.colKey ?? ''}|${mode.rowKey ?? ''}|${mode.rowType ?? ''}|${mode.colType ?? ''}|${mode.maxHops ?? 1}`
    case 'ribbon':
      return [
        'ribbon',
        mode.mode,
        mode.seedIds.join(','),
        mode.direction,
        mode.maxHops,
        mode.directed,
        mode.activePathIndex,
        mode.showAllPaths,
        [...mode.extraNodeIds].sort().join(','),
        mode.isUnrolled,
      ].join('|')
    case 'corral':
      return `corral|${mode.tab}`
  }
}
