import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import type { Camera } from '../../canvas/camera'
import type { GetPosition } from '../../canvas/motion'
import type { CanvasHandle } from '../../canvas/types'
import type { Point, Rect, Size } from '../../geometry'
import { boundsOf, contains, intersects } from '../../graph/geometry'
import { getNodeRect, type HeightOf, type WidthOf } from '../../graph/layout'
import {
  computeAxisLayout,
  computeCompareLayout,
  computeCorralLayout,
  computeGravityLayout,
  computePartWatersPositions,
  computePathRibbonPositions,
  computePivotMatrixLayout,
  computeSheetColumnsLayout,
  type AxisGeometry,
  type CompareGeometry,
  type CorralGeometry,
  type GravityGeometry,
  type PivotGeometry,
  type PivotMatrixConfig,
  type RibbonGeometry,
  type SheetColumnHeader,
} from '../../graph/layouts'
import { groupByEntityType } from '../../graph/layouts/shared'
import {
  isEntityNode,
  isEntityNodeType,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapNode,
  type NodeType,
} from '../../graph/model'
import { getEntityTypeConfig, getNodeSpec } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import {
  computeHygieneReport,
  evaluateQuery,
  findAllSimplePaths,
  getEntityProperty,
  getMultiHopNeighborhood,
  getTopologyLensMatches,
  getTypePropertyStats,
  parsePropertyNumber,
  traceDirectional,
  type GraphPath,
} from '../../graph/queries'
import { getFocusedNodeId, getSelectedNodeIds, selectionOf } from '../../graph/state'
import { useEventCallback } from '../../hooks/use-event-callback'
import type { RowAnchorY } from '../edges/anchors'
import type { Aperture } from '../edges/layout-helpers'
import {
  getEntityTypeLabel,
  getSummonCandidates,
} from '../explore/explore-helpers'
import type {
  CompareDiffKey,
  RowAnchorsChangeHandler,
  SheetRowColumn,
} from '../nodes/entity/types'
import { NODE_GUTTER } from '../nodes/gutter'
import type { ScreenChromeScene } from '../overlays/draw-screen-chrome'
import type {
  AxisDragPreview,
  GhostSlotPreview,
  SummonFootprint,
  WorldChromeScene,
} from '../overlays/draw-world-chrome'
import { computeGraphColumns, SHEET_ROW_HEIGHT } from '../explore/graph-columns'
import { createHitRegistry } from '../overlays/hit-registry'
import {
  GRAPH_VIEW_ID,
  getActiveView,
  updateGraphColumn,
  resolveCurtainMode,
  useExploreStore,
  type ExploreMode,
} from '../state/explore'
import { playSound } from '../sounds/player'
import { useSettings } from '../state/settings'
import { useGraph, useMindMapStore } from '../state/store'
import { useCollapsedCardHeights } from './use-collapsed-card-heights'
import { useLayoutShift, type FocusSnapshot } from './use-layout-shift'

export const PROXY_ID_PREFIX = 'proxy:'

const UNFOLDED_CARD_WIDTH = 340
const UNFOLDED_CARD_MIN_HEIGHT = 320
const COMPARE_CARD_WIDTH = 248
const PIVOT_COL_TILE_WIDTH = 148
const SUMMON_FAR_DISTANCE = 420
const SUMMON_SLOT_GAP = 180
const PROXY_RAIL_GAP = 72
const PROXY_STACK_GAP = 14
const COLLAPSED_HEADER_HEIGHT = 42
const COLLAPSED_HEADER_GAP = 12
const DEFAULT_APERTURE_HALF_SIZE = 80
const MIN_APERTURE_HALF_SIZE = 40
const MAX_APERTURE_HALF_SIZE = 180
const EMPTY_TYPE_SET: ReadonlySet<NodeType> = new Set()
const EMPTY_STRING_SET: ReadonlySet<string> = new Set()

export function isProxyNodeId(id: string): boolean {
  return id.startsWith(PROXY_ID_PREFIX)
}

export function stripProxyNodeId(id: string): string {
  return id.startsWith(PROXY_ID_PREFIX) ? id.slice(PROXY_ID_PREFIX.length) : id
}

type EntityTypePopoverAnchor = {
  entityType: EntityNodeType
  anchorPoint: Point
}

export type MatrixConnectAnchor = {
  fromNodeId: string
  toNodeId: string
  anchorPoint: Point
}

export type AxisLaneDropTarget = {
  entityType: EntityNodeType
  propertyKey: string
  value: string | null
}

type Options = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  focusSnapshotRef: RefObject<FocusSnapshot | null>
  focusVisibleNodeIds: ReadonlySet<string> | null
  ghostSlotRef: RefObject<GhostSlotPreview | null>
  onRevealNode: (nodeId: string) => void
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

/**
 * Computes collapsed `TYPE · COUNT [Unfold Sheet]` headers positioned directly
 * above entity columns when the map is currently laid out in vertical columns.
 */
function computeNeutralColumnHeaders(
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

/** Builds a position-independent signature of document structure & properties. */
function computeDocumentDataKey(doc: MindMapDocument): string {
  let acc = `${JSON.stringify(doc.entityTypes)}:${doc.nodes.length}:${doc.edges.length}|`
  for (const node of doc.nodes) {
    if (isEntityNode(node)) {
      acc += `${node.id}:${node.type}:${node.data.label}:`
      for (const p of node.data.properties) {
        acc += `${p.key}=${p.value};`
      }
      acc += '|'
    } else {
      acc += `${node.id}:t:${node.data.text}|`
    }
  }
  for (const edge of doc.edges) {
    acc += `${edge.id}:${edge.from.nodeId}>${edge.to.nodeId}:${edge.label ?? ''}|`
  }
  return acc
}

function serializeModeKey(mode: ExploreMode): string {
  if (!mode) return 'none'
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
      return `compare|${mode.nodeIds.join(',')}|${mode.depth}|${mode.hideUnrelated}`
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

/**
 * Master controller for all Always-Canvas-First exploration interactions:
 * spatial mode layouts, FocusSnapshot save/restore, Patchbay row anchors,
 * Magnetic Summon Handshake, Telescope Pull proxies, Hold-X X-Ray Aperture,
 * Drag-to-Mutate + counterfactual Axis deltas, and canvas world/screen hits.
 */
export function useExploreController({
  canvasRef,
  heightOf,
  focusSnapshotRef,
  focusVisibleNodeIds,
  ghostSlotRef,
  onRevealNode,
}: Options) {
  const store = useMindMapStore()
  const { run } = store.getState()
  const { restoreFocus } = useLayoutShift({
    canvasRef,
    heightOf,
    focusSnapshotRef,
  })

  const map = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)
  const focusBehavior = useSettings((settings) => settings.focusBehavior)

  const activeMode = useExploreStore((s) => s.activeMode)
  const activeInspection = useExploreStore((s) => s.activeInspection)
  const applyViewFilterInInspection = useExploreStore(
    (s) => s.applyViewFilterInInspection,
  )
  const revealOverrideNodeIds = useExploreStore((s) => s.revealOverrideNodeIds)
  const unfoldedNodeId = useExploreStore((s) => s.unfoldedNodeId)
  const activeLens = useExploreStore((s) => s.activeLens)
  const hiddenTypes = useExploreStore((s) => s.hiddenTypes)
  const hiddenEdgeLabels = useExploreStore((s) => s.hiddenEdgeLabels)
  const hideUnconnectedByFilter = useExploreStore(
    (s) => s.hideUnconnectedByFilter,
  )
  const workingSetIds = useExploreStore((s) => s.workingSetIds)
  const pulledProxyIds = useExploreStore((s) => s.pulledProxyIds)
  const summon = useExploreStore((s) => s.summon)
  const hoveredProvenance = useExploreStore((s) => s.hoveredProvenance)
  const curtainMode = useExploreStore((s) => s.curtainMode)
  const edgeLabelMode = useExploreStore((s) => s.edgeLabelMode)
  const semanticEdgeStyles = useExploreStore((s) => s.semanticEdgeStyles)

  // Trace and Paths default to the Full Unfiltered Graph for safety unless
  // the user explicitly opts into applying the active view's filters.
  const isUnfilteredRibbon =
    activeInspection?.kind === 'ribbon' && !applyViewFilterInInspection
  const effectiveHiddenTypes = isUnfilteredRibbon ? EMPTY_TYPE_SET : hiddenTypes
  const effectiveHiddenEdgeLabels = isUnfilteredRibbon
    ? EMPTY_STRING_SET
    : hiddenEdgeLabels
  const effectiveHideUnconnected = isUnfilteredRibbon
    ? false
    : hideUnconnectedByFilter

  const [typeEditor, setTypeEditor] =
    useState<EntityTypePopoverAnchor | null>(null)
  const [rollupPopover, setRollupPopover] =
    useState<EntityTypePopoverAnchor | null>(null)
  const [matrixConnect, setMatrixConnect] =
    useState<MatrixConnectAnchor | null>(null)
  const [proxyViewportWorld, setProxyViewportWorld] = useState<Rect | null>(null)

  const hitRegistryRef = useRef(createHitRegistry())
  const rowAnchorsRef = useRef(new Map<string, Map<string, number>>())

  // Zero-rerender pointer, aperture, and drag refs
  const lastWorldPointRef = useRef<Point | null>(null)
  const lastScreenPointRef = useRef<Point | null>(null)
  const isXHeldRef = useRef(false)
  const isAltHeldRef = useRef(false)
  const apertureHalfSizeRef = useRef(DEFAULT_APERTURE_HALF_SIZE)
  const apertureRef = useRef<Aperture | null>(null)
  const draggingNodeIdRef = useRef<string | null>(null)
  const axisDragPreviewRef = useRef<AxisDragPreview | null>(null)

  // Reduced motion preference
  const reducedMotionRef = useRef(false)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotionRef.current = mq.matches
    const onChange = (event: MediaQueryListEvent) => {
      reducedMotionRef.current = event.matches
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Hold-X X-Ray Aperture & Alt key tracking (zero React re-renders)
  useEffect(() => {
    const syncAperture = () => {
      apertureRef.current =
        isXHeldRef.current && lastWorldPointRef.current
          ? {
              center: lastWorldPointRef.current,
              halfSize: apertureHalfSizeRef.current,
            }
          : null
      canvasRef.current?.requestDraw()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Alt') {
        isAltHeldRef.current = true
      }
      if (
        (event.key === 'x' || event.key === 'X') &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isEditableElement(event.target)
      ) {
        if (!isXHeldRef.current) {
          isXHeldRef.current = true
          syncAperture()
        }
      }
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Alt') {
        isAltHeldRef.current = false
      }
      if (event.key === 'x' || event.key === 'X') {
        if (isXHeldRef.current) {
          isXHeldRef.current = false
          syncAperture()
        }
      }
    }

    const onBlur = () => {
      isAltHeldRef.current = false
      if (isXHeldRef.current) {
        isXHeldRef.current = false
        syncAperture()
      }
    }

    const onWheel = (event: WheelEvent) => {
      if (!isXHeldRef.current) return
      event.preventDefault()
      event.stopPropagation()
      const delta = event.deltaY > 0 ? -12 : 12
      apertureHalfSizeRef.current = Math.max(
        MIN_APERTURE_HALF_SIZE,
        Math.min(MAX_APERTURE_HALF_SIZE, apertureHalfSizeRef.current + delta),
      )
      syncAperture()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    window.addEventListener('wheel', onWheel, { passive: false, capture: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('wheel', onWheel, { capture: true })
    }
  }, [canvasRef])

  const handleRowAnchorsChange = useCallback<RowAnchorsChangeHandler>(
    (nodeId, anchors) => {
      if (!anchors || anchors.size === 0) {
        rowAnchorsRef.current.delete(nodeId)
      } else {
        rowAnchorsRef.current.set(nodeId, anchors)
      }
      canvasRef.current?.requestDraw()
    },
    [canvasRef],
  )

  const graphSpec = useExploreStore((s) => getActiveView(s).spec)
  const previewLayout = useExploreStore((s) => s.arrangePreview?.layout)
  const hasFocusLayout =
    getFocusedNodeId(selection, focusBehavior === 'relayout') !== null
  // Leave manually arranged maps alone until a column preference is set.
  const homeSpec =
    graphSpec.kind === 'graph' &&
    !activeMode &&
    !unfoldedNodeId &&
    !hasFocusLayout &&
    (previewLayout ?? graphSpec.layout) !== 'cloud' &&
    (graphSpec.columns ||
      effectiveHiddenTypes.size > 0 ||
      graphSpec.layout === 'columns' ||
      map.entityTypes?.some((t) => t.defaultGroupBy !== undefined))
      ? graphSpec
      : null

  // Exclude x/y so applying a layout never triggers another layout.
  const contentKey = useMemo(() => computeDocumentDataKey(map), [map])
  const modeKey = useMemo(() => serializeModeKey(activeMode), [activeMode])
  const cardHeights = useCollapsedCardHeights(
    heightOf,
    contentKey,
    activeMode ?? homeSpec,
    !hasFocusLayout && !unfoldedNodeId &&
      graphSpec.kind === 'graph' && (previewLayout ?? graphSpec.layout) !== 'cloud',
    effectiveHiddenTypes,
  )
  const dataKey = contentKey + '|' + cardHeights
  const ribbonFilterKey = useMemo(() => {
    if (activeMode?.kind !== 'ribbon') return ''
    if (
      effectiveHiddenTypes.size === 0 &&
      effectiveHiddenEdgeLabels.size === 0
    ) {
      return 'full'
    }
    return [
      'filtered',
      [...effectiveHiddenTypes].sort().join(','),
      [...effectiveHiddenEdgeLabels].sort().join(','),
      [...revealOverrideNodeIds].sort().join(','),
    ].join('|')
  }, [
    activeMode?.kind,
    effectiveHiddenTypes,
    effectiveHiddenEdgeLabels,
    revealOverrideNodeIds,
  ])

  const connectedToVisibleEdge = useMemo(() => {
    if (!effectiveHideUnconnected || !effectiveHiddenEdgeLabels.size) return null
    const ids = new Set<string>()
    for (const edge of map.edges) {
      if (effectiveHiddenEdgeLabels.has(edge.label ?? '')) continue
      ids.add(edge.from.nodeId)
      ids.add(edge.to.nodeId)
    }
    return ids
  }, [effectiveHideUnconnected, effectiveHiddenEdgeLabels, map.edges])

  // Helper to measure a node's size for spatial layouts without reading refs during render.
  const createLayoutSizeOf = useCallback(
    (doc: MindMapDocument, mode: ExploreMode) =>
      (node: MindMapNode): Size => {
        const spec = getNodeSpec(node.type, doc.entityTypes)
        const baseW = spec.size.width
        const baseH = heightOf(node.id) ?? spec.size.height

        if (mode?.kind === 'sheet' && node.type === mode.entityType) {
          return { width: baseW, height: SHEET_ROW_HEIGHT }
        }
        if (mode?.kind === 'compare' && mode.nodeIds.includes(node.id)) {
          return { width: COMPARE_CARD_WIDTH, height: Math.max(baseH, 92) }
        }
        if (
          mode?.kind === 'pivot' &&
          mode.mode === 'relation-matrix' &&
          mode.colType === node.type
        ) {
          return { width: PIVOT_COL_TILE_WIDTH, height: Math.max(baseH, 44) }
        }
        return { width: baseW, height: baseH }
      },
    [heightOf],
  )

  // Compute spatial mode layout + geometry whenever `modeKey` or `dataKey` changes.
  const modeComputation = useMemo(() => {
    void dataKey
    void modeKey
    void ribbonFilterKey
    const doc = store.getState().graph.document
    const sizeOf = createLayoutSizeOf(doc, activeMode)

    let positions: Map<string, Point> | null = null
    let frameBounds: Rect | null = null
    let sheetHeaders: SheetColumnHeader[] | undefined
    let sheetWidthByNodeId = new Map<string, number>()
    const sheetColumns = new Map<NodeType, SheetRowColumn[]>()
    let home: ReturnType<typeof computeGraphColumns> | undefined
    let sheetFilteredOutIds: Set<string> | null = null
    let sheetHiddenIds: Set<string> | null = null
    let axisGeometry: AxisGeometry | null = null
    let axisActiveIds: Set<string> | null = null
    let timelineArcNodeIds: Set<string> | null = null
    let gravityGeometry: GravityGeometry | null = null
    let gravityMatchIds: Set<string> | null = null
    let compareGeometry: CompareGeometry | null = null
    let compareBottomPortNodeIds: Set<string> | null = null
    let pivotGeometry: PivotGeometry | null = null
    let ribbonGeometry: RibbonGeometry | null = null
    let ribbonActiveNodeIds: Set<string> | null = null
    let ribbonActiveEdgeIds: Set<string> | null = null
    let corralGeometry: CorralGeometry | null = null

    if (homeSpec) {
      const nodes = doc.nodes.filter(
        (node) =>
          revealOverrideNodeIds.has(node.id) ||
          (!effectiveHiddenTypes.has(node.type) &&
            (!connectedToVisibleEdge || connectedToVisibleEdge.has(node.id))),
      )
      home = computeGraphColumns({ ...doc, nodes }, homeSpec, sizeOf)
      sheetHeaders = home.headers
      sheetWidthByNodeId = home.sheetWidthByNodeId
      frameBounds = home.bounds
      for (const header of sheetHeaders) {
        if (header.columns) sheetColumns.set(header.entityType, header.columns)
      }
    } else if (activeMode?.kind === 'sheet') {
      let docForSheet = doc
      if (activeMode.filterQuery.trim()) {
        const { matchedIds } = evaluateQuery(doc, activeMode.filterQuery)
        const nonMatches = new Set<string>()
        for (const node of doc.nodes) {
          if (node.type === activeMode.entityType && !matchedIds.has(node.id)) {
            nonMatches.add(node.id)
          }
        }
        if (nonMatches.size > 0) {
          sheetFilteredOutIds = nonMatches
          if (activeMode.compactMatches) {
            sheetHiddenIds = nonMatches
            docForSheet = {
              ...doc,
              nodes: doc.nodes.filter((n) => !nonMatches.has(n.id)),
            }
          }
        }
      }

      const sortBy = activeMode.sortKey
        ? new Map([
            [
              activeMode.entityType,
              { key: activeMode.sortKey, dir: activeMode.sortDir },
            ],
          ])
        : undefined
      const groupBy = activeMode.groupBy
        ? new Map([[activeMode.entityType, activeMode.groupBy]])
        : undefined
      const rollupsByType =
        activeMode.rollups.length > 0
          ? new Map([[activeMode.entityType, activeMode.rollups]])
          : undefined

      const res = computeSheetColumnsLayout(
        docForSheet,
        {
          unfoldedTypes: new Set([activeMode.entityType]),
          sortBy,
          groupBy,
          rollupsByType,
        },
        sizeOf,
      )
      if (activeMode.alignNeighbors) {
        alignSheetNeighbors(docForSheet, activeMode.entityType, res.positions, sizeOf)
      }
      positions = res.positions
      sheetHeaders = res.headers
      sheetWidthByNodeId = res.sheetWidthByNodeId

      const unfoldedHeader = res.headers.find(
        (h) => h.entityType === activeMode.entityType && h.isUnfolded,
      )
      if (unfoldedHeader?.columns) {
        const rollupById = new Map(activeMode.rollups.map((r) => [r.id, r]))
        sheetColumns.set(activeMode.entityType, unfoldedHeader.columns.map((col) => ({
          key: col.key,
          label: col.label,
          width: col.width,
          ...(col.isRollup ? { isRollup: true } : {}),
          ...(col.rollupId && rollupById.has(col.rollupId)
            ? { rollupSpec: rollupById.get(col.rollupId) }
            : {}),
        })))
        const rects: Rect[] = [
          {
            ...unfoldedHeader.rect,
            y: unfoldedHeader.rect.y - 36,
            height: unfoldedHeader.rect.height + 36,
          },
        ]
        if (unfoldedHeader.footerRect) rects.push(unfoldedHeader.footerRect)
        frameBounds = boundsOf(rects)
      }
    } else if (activeMode?.kind === 'axis') {
      const res = computeAxisLayout(
        doc,
        {
          entityType: activeMode.entityType,
          propertyKey: activeMode.propertyKey,
          isTimeline: activeMode.isTimeline,
        },
        sizeOf,
      )
      positions = res.positions
      axisGeometry = res.geometry
      frameBounds = res.geometry.stageBounds

      const primaryIds = new Set<string>()
      for (const lane of res.geometry.lanes) {
        for (const id of lane.nodeIds) primaryIds.add(id)
      }
      axisActiveIds = new Set(primaryIds)
      for (const edge of doc.edges) {
        if (primaryIds.has(edge.from.nodeId)) axisActiveIds.add(edge.to.nodeId)
        if (primaryIds.has(edge.to.nodeId)) axisActiveIds.add(edge.from.nodeId)
      }
      if (res.geometry.isTimeline) {
        timelineArcNodeIds = primaryIds
      }
    } else if (activeMode?.kind === 'gravity') {
      const { matchedIds } = evaluateQuery(doc, activeMode.query)
      gravityMatchIds = matchedIds
      const res = computeGravityLayout(
        doc,
        {
          matchIds: matchedIds,
          hopDepth: activeMode.hopDepth,
          direction: activeMode.direction,
          pinnedIds: activeMode.pinnedIds,
          excludedIds: activeMode.excludedIds,
          queryLabel: activeMode.query,
        },
        sizeOf,
      )
      positions = res.positions
      gravityGeometry = res.geometry
      frameBounds = res.geometry.frameRect
    } else if (activeMode?.kind === 'compare') {
      const res = computeCompareLayout(
        doc,
        activeMode.nodeIds,
        activeMode.depth,
        sizeOf,
      )
      positions = res.positions
      compareGeometry = res.geometry
      compareBottomPortNodeIds = new Set(res.geometry.compareIds)
      const zoneRects: Rect[] = [res.geometry.topRowRect]
      if (res.geometry.sharedRect) zoneRects.push(res.geometry.sharedRect)
      for (const u of res.geometry.uniqueRects) zoneRects.push(u.rect)
      frameBounds = boundsOf(zoneRects)
    } else if (activeMode?.kind === 'pivot') {
      let pivotConfig: PivotMatrixConfig | null = null
      if (
        activeMode.mode === 'card-grid' &&
        activeMode.entityType &&
        activeMode.colKey &&
        activeMode.rowKey
      ) {
        pivotConfig = {
          mode: 'card-grid',
          entityType: activeMode.entityType,
          colKey: activeMode.colKey,
          rowKey: activeMode.rowKey,
        }
      } else if (
        activeMode.mode === 'relation-matrix' &&
        activeMode.rowType &&
        activeMode.colType
      ) {
        pivotConfig = {
          mode: 'relation-matrix',
          rowType: activeMode.rowType,
          colType: activeMode.colType,
          maxHops: activeMode.maxHops ?? 1,
        }
      }
      if (pivotConfig) {
        const res = computePivotMatrixLayout(doc, pivotConfig, sizeOf)
        positions = res.positions
        pivotGeometry = res.geometry
        const padLeft = pivotConfig.mode === 'card-grid' ? 160 : 260
        const padTop = pivotConfig.mode === 'card-grid' ? 56 : 90
        frameBounds = {
          x: res.geometry.gridRect.x - padLeft,
          y: res.geometry.gridRect.y - padTop,
          width: res.geometry.gridRect.width + padLeft + 24,
          height: res.geometry.gridRect.height + padTop + 24,
        }
      }
    } else if (activeMode?.kind === 'ribbon') {
      const docForRibbon: MindMapDocument =
        effectiveHiddenTypes.size > 0 || effectiveHiddenEdgeLabels.size > 0
          ? {
              ...doc,
              nodes: doc.nodes.filter(
                (node) =>
                  !effectiveHiddenTypes.has(node.type) ||
                  revealOverrideNodeIds.has(node.id),
              ),
              edges: doc.edges.filter(
                (edge) => !effectiveHiddenEdgeLabels.has(edge.label ?? ''),
              ),
            }
          : doc
      let activePaths: GraphPath[] = []
      const nodeIds = new Set<string>(activeMode.seedIds)
      const edgeIds = new Set<string>()

      if (activeMode.mode === 'paths' && activeMode.seedIds.length >= 2) {
        const allPaths = findAllSimplePaths(
          docForRibbon,
          activeMode.seedIds[0],
          activeMode.seedIds[1],
          { maxHops: activeMode.maxHops, directed: activeMode.directed },
        )
        if (allPaths.length > 0) {
          activePaths = activeMode.showAllPaths
            ? allPaths
            : [allPaths[Math.min(activeMode.activePathIndex, allPaths.length - 1)]]
        }
        for (const p of activePaths) {
          for (const nid of p.nodeIds) nodeIds.add(nid)
          for (const eid of p.edgeIds) edgeIds.add(eid)
        }
      } else if (activeMode.mode === 'trace' && activeMode.seedIds.length >= 1) {
        const traceRes =
          activeMode.direction === 'upstream' ||
          activeMode.direction === 'downstream'
            ? Number.isFinite(activeMode.maxHops)
              ? getMultiHopNeighborhood(
                  docForRibbon,
                  activeMode.seedIds,
                  activeMode.maxHops,
                  activeMode.direction === 'upstream' ? 'in' : 'out',
                )
              : traceDirectional(
                  docForRibbon,
                  activeMode.seedIds[0],
                  activeMode.direction,
                )
            : getMultiHopNeighborhood(
                docForRibbon,
                activeMode.seedIds,
                activeMode.maxHops,
                'both',
              )
        for (const nid of traceRes.nodeIds) nodeIds.add(nid)
        for (const eid of traceRes.edgeIds) edgeIds.add(eid)
        activePaths = buildTracePaths(
          docForRibbon,
          activeMode.seedIds,
          traceRes.hopByNodeId,
          traceRes.edgeIds,
          activeMode.direction,
        )
      }

      // Include any ribbon nodes expanded via `+N` triggers.
      if (activeMode.extraNodeIds.size > 0) {
        for (const extraId of activeMode.extraNodeIds) {
          nodeIds.add(extraId)
        }
        for (const edge of docForRibbon.edges) {
          if (nodeIds.has(edge.from.nodeId) && nodeIds.has(edge.to.nodeId)) {
            edgeIds.add(edge.id)
          }
        }
        if (activeMode.isUnrolled && activePaths.length > 0) {
          const inPaths = new Set(activePaths.flatMap((p) => p.nodeIds))
          const extras: GraphPath[] = []
          for (const extraId of activeMode.extraNodeIds) {
            if (inPaths.has(extraId)) continue
            const hostEdge = docForRibbon.edges.find(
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

      ribbonActiveNodeIds = nodeIds
      ribbonActiveEdgeIds = edgeIds

      if (activeMode.isUnrolled && activePaths.length > 0) {
        const seedPoints = activeMode.seedIds
          .map((id) => {
            const n = doc.nodes.find((candidate) => candidate.id === id)
            return n ? { x: n.x, y: n.y } : null
          })
          .filter((p): p is Point => p !== null)
        const anchorCenter: Point =
          seedPoints.length > 0
            ? {
                x:
                  seedPoints.reduce((s, p) => s + p.x, 0) / seedPoints.length,
                y:
                  seedPoints.reduce((s, p) => s + p.y, 0) / seedPoints.length,
              }
            : { x: 0, y: 0 }

        const res = computePathRibbonPositions(
          doc,
          activePaths,
          anchorCenter,
          sizeOf,
        )
        positions = res.positions
        ribbonGeometry = res.geometry
        if (res.geometry.columns.length > 0) {
          const firstCol = res.geometry.columns[0]
          const lastCol = res.geometry.columns[res.geometry.columns.length - 1]
          frameBounds = {
            x: firstCol.x - 24,
            y: res.geometry.corridorTop - 44,
            width: lastCol.x + lastCol.width - firstCol.x + 48,
            height:
              res.geometry.corridorBottom - res.geometry.corridorTop + 72,
          }
        }
      }
    } else if (activeMode?.kind === 'corral') {
      const res = computeCorralLayout(doc, activeMode.tab, sizeOf)
      positions = res.positions
      corralGeometry = res.geometry
      if (res.geometry.zones.length > 0) {
        frameBounds = boundsOf(res.geometry.zones.map((z) => z.rect))
      }
    }

    return {
      positions,
      frameBounds,
      sheetHeaders,
      sheetWidthByNodeId,
      homePositions: home?.positions,
      homeSort: home?.sortBy,
      sheetColumns,
      sheetFilteredOutIds,
      sheetHiddenIds,
      axisGeometry,
      axisActiveIds,
      timelineArcNodeIds,
      gravityGeometry,
      gravityMatchIds,
      compareGeometry,
      compareBottomPortNodeIds,
      pivotGeometry,
      ribbonGeometry,
      ribbonActiveNodeIds,
      ribbonActiveEdgeIds,
      corralGeometry,
    }
  }, [
    activeMode,
    homeSpec,
    connectedToVisibleEdge,
    dataKey,
    modeKey,
    ribbonFilterKey,
    effectiveHiddenTypes,
    effectiveHiddenEdgeLabels,
    revealOverrideNodeIds,
    store,
    createLayoutSizeOf,
  ])

  const selectedIds = useMemo(() => getSelectedNodeIds(selection), [selection])
  // Pure planned width lookup (safe during render / useMemo, zero ref reads).
  const plannedWidthOf = useCallback<WidthOf>(
    (id) => {
      if (unfoldedNodeId === id) return UNFOLDED_CARD_WIDTH
      const sheetW = modeComputation.sheetWidthByNodeId.get(id)
      if (sheetW !== undefined) return sheetW
      if (activeMode?.kind === 'compare' && activeMode.nodeIds.includes(id)) {
        return COMPARE_CARD_WIDTH
      }
      if (
        activeMode?.kind === 'pivot' &&
        activeMode.mode === 'relation-matrix' &&
        activeMode.colType
      ) {
        const node = store
          .getState()
          .graph.document.nodes.find((n) => n.id === id)
        if (node?.type === activeMode.colType) return PIVOT_COL_TILE_WIDTH
      }
      return undefined
    },
    [unfoldedNodeId, modeComputation.sheetWidthByNodeId, activeMode, store],
  )

  // Dynamic `widthOf` combining planned mode widths with live measured DOM sizes
  // (used in canvas draw passes, hit-testing, and pointer callbacks).
  const widthOf = useCallback<WidthOf>(
    (id) => {
      const planned = plannedWidthOf(id)
      if (planned !== undefined) return planned
      const measured = canvasRef.current?.getItemSize(id)
      return measured ? measured.width - NODE_GUTTER * 2 : undefined
    },
    [plannedWidthOf, canvasRef],
  )

  // Neutral collapsed column headers when no mode/unfold/focus is active.
  const neutralSheetHeaders = useMemo(() => {
    if (homeSpec || activeMode !== null || unfoldedNodeId !== null) return undefined
    if (hasFocusLayout) return undefined
    const sizeOf = (node: MindMapNode): Size => {
      const spec = getNodeSpec(node.type, map.entityTypes)
      return {
        width: plannedWidthOf(node.id) ?? spec.size.width,
        height: heightOf(node.id) ?? spec.size.height,
      }
    }
    const headers = computeNeutralColumnHeaders(map, sizeOf)
    return headers.length > 0 ? headers : undefined
  }, [
    activeMode,
    unfoldedNodeId,
    hasFocusLayout,
    homeSpec,
    map,
    plannedWidthOf,
    heightOf,
  ])

  const effectiveSheetHeaders =
    modeComputation.sheetHeaders ?? neutralSheetHeaders

  // FocusSnapshot lifecycle: save before spatial shift, apply positions, restore on exit.
  const isSpatialShiftActive =
    modeComputation.positions !== null ||
    (activeMode === null && unfoldedNodeId !== null)
  const wasSpatialShiftActiveRef = useRef(false)
  const lastAppliedShiftKeyRef = useRef<string | null>(null)
  const lastFramedKeyRef = useRef<string | null>(null)

  const frameModeKey =
    activeMode === null
      ? unfoldedNodeId
        ? `unfold:${unfoldedNodeId}`
        : 'none'
      : modeKey

  useLayoutEffect(() => {
    const doc = store.getState().graph.document

    if (!isSpatialShiftActive) {
      if (wasSpatialShiftActiveRef.current) {
        wasSpatialShiftActiveRef.current = false
        lastAppliedShiftKeyRef.current = null
        lastFramedKeyRef.current = null
        restoreFocus()
      }
      return
    }

    const ensureSnapshot = () => {
      const existing = focusSnapshotRef.current
      const isStale =
        existing !== null &&
        !doc.nodes.some((node) => existing.positions.has(node.id))
      if (!existing || isStale) {
        focusSnapshotRef.current = {
          positions: new Map(
            doc.nodes.map((node) => [node.id, { x: node.x, y: node.y }]),
          ),
          camera: canvasRef.current?.getCamera() ?? null,
        }
      }
    }

    if (modeComputation.positions) {
      const shiftKey = `${modeKey}::${dataKey}::${ribbonFilterKey}`
      if (lastAppliedShiftKeyRef.current === shiftKey) return
      ensureSnapshot()
      wasSpatialShiftActiveRef.current = true
      lastAppliedShiftKeyRef.current = shiftKey

      run(
        ops.shiftLayout({
          kind: 'positions',
          positions: modeComputation.positions,
        }),
      )
      if (
        modeComputation.frameBounds &&
        lastFramedKeyRef.current !== frameModeKey
      ) {
        lastFramedKeyRef.current = frameModeKey
        canvasRef.current?.fit(modeComputation.frameBounds)
      }
      return
    }

    // Part-the-Waters Focus Card when `activeMode === null && unfoldedNodeId !== null`.
    if (activeMode === null && unfoldedNodeId !== null) {
      const shiftKey = `unfold:${unfoldedNodeId}`
      if (lastAppliedShiftKeyRef.current === shiftKey) return
      const target = doc.nodes.find((n) => n.id === unfoldedNodeId)
      if (!target) return

      ensureSnapshot()
      wasSpatialShiftActiveRef.current = true
      lastAppliedShiftKeyRef.current = shiftKey

      const snapPositions = focusSnapshotRef.current?.positions
      const baseDoc: MindMapDocument = snapPositions
        ? {
            ...doc,
            nodes: doc.nodes.map((node) => {
              const orig = snapPositions.get(node.id)
              return orig ? { ...node, x: orig.x, y: orig.y } : node
            }),
          }
        : doc

      const baseTarget = baseDoc.nodes.find((n) => n.id === unfoldedNodeId) ?? target
      const expandedRect: Rect = {
        x: baseTarget.x,
        y: baseTarget.y,
        width: UNFOLDED_CARD_WIDTH,
        height: Math.max(heightOf(unfoldedNodeId) ?? UNFOLDED_CARD_MIN_HEIGHT, UNFOLDED_CARD_MIN_HEIGHT),
      }
      const sizeOf = (node: MindMapNode): Size => {
        const spec = getNodeSpec(node.type, doc.entityTypes)
        const measured = canvasRef.current?.getItemSize(node.id)
        return {
          width: measured ? measured.width - NODE_GUTTER * 2 : spec.size.width,
          height: heightOf(node.id) ?? spec.size.height,
        }
      }
      const parted = computePartWatersPositions(
        baseDoc,
        unfoldedNodeId,
        expandedRect,
        sizeOf,
      )
      run(ops.shiftLayout({ kind: 'positions', positions: parted }))
      if (lastFramedKeyRef.current !== frameModeKey) {
        lastFramedKeyRef.current = frameModeKey
        canvasRef.current?.reveal({
          x: expandedRect.x - 24,
          y: expandedRect.y - 24,
          width: expandedRect.width + 48,
          height: expandedRect.height + 48,
        })
      }
    }
  }, [
    isSpatialShiftActive,
    activeMode,
    unfoldedNodeId,
    modeComputation.positions,
    modeComputation.frameBounds,
    modeKey,
    dataKey,
    ribbonFilterKey,
    frameModeKey,
    store,
    run,
    focusSnapshotRef,
    canvasRef,
    heightOf,
    restoreFocus,
  ])

  // Home positions belong to the graph itself, outside inspection snapshots.
  const homeFrameKey = homeSpec && JSON.stringify([
    map.entityTypes?.map(({ type, defaultGroupBy }) => {
      const column = homeSpec.columns?.[type]
      return [type, column?.view, column?.groupBy === undefined ? defaultGroupBy : column.groupBy]
    }),
    [...effectiveHiddenTypes],
    cardHeights,
    previewLayout,
  ])
  const lastHomeFrame = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (modeComputation.homePositions) {
      run(ops.shiftLayout({ kind: 'positions', positions: modeComputation.homePositions }))
      if (
        modeComputation.frameBounds &&
        lastHomeFrame.current !== homeFrameKey &&
        !store.getState().graph.editing
      ) {
        canvasRef.current?.fit(modeComputation.frameBounds)
      }
    }
    lastHomeFrame.current = homeFrameKey
  }, [modeComputation, homeFrameKey, run, canvasRef, store])

  // Magnetic Summon & Handshake (`positionOverrides` + `summonFootprints`).
  const { positionOverrides, summonFootprints } = useMemo(() => {
    if (!summon) {
      return {
        positionOverrides: null as ReadonlyMap<string, Point> | null,
        summonFootprints: undefined as SummonFootprint[] | undefined,
      }
    }
    const sourceNode = map.nodes.find((n) => n.id === summon.sourceId)
    if (!sourceNode) {
      return {
        positionOverrides: null,
        summonFootprints: undefined,
      }
    }

    const sourceRect = getNodeRect(sourceNode, heightOf, plannedWidthOf)
    const candidates = getSummonCandidates(map, summon).slice(0, 3)
    const farCandidates = candidates.filter((candidate) => {
      const dx = candidate.x - sourceNode.x
      const dy = candidate.y - sourceNode.y
      return Math.hypot(dx, dy) > SUMMON_FAR_DISTANCE
    })

    if (farCandidates.length === 0) {
      return {
        positionOverrides: null,
        summonFootprints: undefined,
      }
    }

    const overrides = new Map<string, Point>()
    const footprints: SummonFootprint[] = []
    const sizes = farCandidates.map((candidate) => {
      const rect = getNodeRect(candidate, heightOf, plannedWidthOf)
      return { width: rect.width, height: rect.height }
    })
    const totalH =
      sizes.reduce((sum, s) => sum + s.height, 0) +
      Math.max(0, sizes.length - 1) * 16
    let cursorY = sourceRect.y + sourceRect.height / 2 - totalH / 2

    farCandidates.forEach((candidate, idx) => {
      const { width, height } = sizes[idx]
      const slotX =
        summon.direction === 'out'
          ? sourceRect.x + sourceRect.width + SUMMON_SLOT_GAP
          : sourceRect.x - width - SUMMON_SLOT_GAP
      const slotPos: Point = { x: slotX, y: cursorY }
      overrides.set(candidate.id, slotPos)
      footprints.push({
        nodeId: candidate.id,
        home: { x: candidate.x, y: candidate.y },
        current: slotPos,
        width,
        height,
      })
      cursorY += height + 16
    })

    return { positionOverrides: overrides, summonFootprints: footprints }
  }, [summon, map, heightOf, plannedWidthOf])

  // Topology lens matches & hygiene report for badges/notches/bearing ticks.
  const lensMatches = useMemo(
    () => (activeLens ? getTopologyLensMatches(map, activeLens) : null),
    [map, activeLens],
  )

  const hygieneIds = useMemo(() => {
    if (activeMode?.kind !== 'corral') return null
    const report = computeHygieneReport(map)
    const ids = new Set<string>()
    for (const item of report.invalidProperties) ids.add(item.nodeId)
    for (const item of report.missingProperties) ids.add(item.nodeId)
    for (const item of report.brokenLinks) ids.add(item.nodeId)
    return ids.size > 0 ? ids : null
  }, [activeMode?.kind, map])

  // Visible nodes (combining hiddenTypes, hideUnconnectedByFilter, focusHideOthers,
  // compare.hideUnrelated, pivot off-stage, and sheet compactMatches).
  const { visibleNodeIds, visibleRealNodes } = useMemo(() => {
    const compareHidden =
      activeMode?.kind === 'compare' &&
      activeMode.hideUnrelated &&
      modeComputation.compareGeometry
        ? modeComputation.compareGeometry.activeIds
        : null
    const pivotVisible =
      activeMode?.kind === 'pivot' && modeComputation.pivotGeometry
        ? modeComputation.pivotGeometry.activeIds
        : null
    const sheetHidden = modeComputation.sheetHiddenIds

    const hasFilter =
      effectiveHiddenTypes.size > 0 ||
      connectedToVisibleEdge !== null ||
      focusVisibleNodeIds !== null ||
      compareHidden !== null ||
      pivotVisible !== null ||
      sheetHidden !== null

    if (!hasFilter) {
      return {
        visibleNodeIds: null as ReadonlySet<string> | null,
        visibleRealNodes: map.nodes,
      }
    }

    const ids = new Set<string>()
    const filtered: MindMapNode[] = []
    for (const node of map.nodes) {
      const isRevealOverride = revealOverrideNodeIds.has(node.id)
      if (!isRevealOverride && effectiveHiddenTypes.has(node.type)) continue
      if (focusVisibleNodeIds && !focusVisibleNodeIds.has(node.id)) continue
      if (
        !isRevealOverride &&
        connectedToVisibleEdge &&
        !connectedToVisibleEdge.has(node.id)
      ) {
        continue
      }
      if (compareHidden && !compareHidden.has(node.id)) continue
      if (pivotVisible && !pivotVisible.has(node.id)) continue
      if (sheetHidden && sheetHidden.has(node.id)) continue
      ids.add(node.id)
      filtered.push(node)
    }

    return {
      visibleNodeIds: ids as ReadonlySet<string>,
      visibleRealNodes: filtered,
    }
  }, [
    map.nodes,
    connectedToVisibleEdge,
    effectiveHiddenTypes,
    revealOverrideNodeIds,
    focusVisibleNodeIds,
    activeMode,
    modeComputation.compareGeometry,
    modeComputation.pivotGeometry,
    modeComputation.sheetHiddenIds,
  ])

  // Sync viewport world rect ONLY while Telescope Pull proxies are active.
  const syncProxyViewport = useCallback(
    (camera?: Camera) => {
      if (useExploreStore.getState().pulledProxyIds.length === 0) return
      const handle = canvasRef.current
      const cam = camera ?? handle?.getCamera()
      const viewport = handle?.getViewportSize()
      if (!cam || !viewport || viewport.width <= 0 || viewport.height <= 0) {
        return
      }
      const zoom = Math.max(cam.zoom, 0.01)
      const next: Rect = {
        x: -cam.x / zoom,
        y: -cam.y / zoom,
        width: viewport.width / zoom,
        height: viewport.height / zoom,
      }
      setProxyViewportWorld((prev) =>
        prev &&
        Math.abs(prev.x - next.x) < 4 &&
        Math.abs(prev.y - next.y) < 4 &&
        Math.abs(prev.width - next.width) < 4 &&
        Math.abs(prev.height - next.height) < 4
          ? prev
          : next,
      )
    },
    [canvasRef],
  )

  // Telescope Pull virtual proxy cards placed beside the active anchor node.
  const proxyNodes = useMemo<MindMapNode[]>(() => {
    if (pulledProxyIds.length === 0) return []
    const anchorId = selectedIds[0] ?? unfoldedNodeId
    if (!anchorId) return []
    const anchorNode = map.nodes.find((n) => n.id === anchorId)
    if (!anchorNode) return []

    const anchorRect = getNodeRect(anchorNode, heightOf, plannedWidthOf)
    const leftProxies: MindMapNode[] = []
    const rightProxies: MindMapNode[] = []

    for (const realId of pulledProxyIds) {
      if (realId === anchorId) continue
      const realNode = map.nodes.find((n) => n.id === realId)
      if (!realNode) continue
      const realRect = getNodeRect(realNode, heightOf, plannedWidthOf)
      if (proxyViewportWorld && intersects(realRect, proxyViewportWorld)) continue
      if (realRect.x + realRect.width / 2 < anchorRect.x + anchorRect.width / 2) {
        leftProxies.push(realNode)
      } else {
        rightProxies.push(realNode)
      }
    }

    const result: MindMapNode[] = []
    const placeRail = (list: MindMapNode[], side: 'left' | 'right') => {
      if (list.length === 0) return
      const heights = list.map((n) => (heightOf(n.id) ?? 64) + 24)
      const totalH =
        heights.reduce((s, h) => s + h, 0) +
        Math.max(0, list.length - 1) * PROXY_STACK_GAP
      let y = anchorRect.y + anchorRect.height / 2 - totalH / 2
      list.forEach((realNode, i) => {
        const spec = getNodeSpec(realNode.type, map.entityTypes)
        const w = spec.size.width
        const x =
          side === 'left'
            ? anchorRect.x - w - PROXY_RAIL_GAP
            : anchorRect.x + anchorRect.width + PROXY_RAIL_GAP
        result.push({
          ...realNode,
          id: `${PROXY_ID_PREFIX}${realNode.id}`,
          x,
          y,
        } as MindMapNode)
        y += heights[i] + PROXY_STACK_GAP
      })
    }

    placeRail(leftProxies, 'left')
    placeRail(rightProxies, 'right')
    return result
  }, [
    pulledProxyIds,
    selectedIds,
    unfoldedNodeId,
    map,
    heightOf,
    plannedWidthOf,
    proxyViewportWorld,
  ])

  const canvasItems = useMemo<readonly MindMapNode[]>(
    () =>
      proxyNodes.length > 0
        ? [...visibleRealNodes, ...proxyNodes]
        : visibleRealNodes,
    [visibleRealNodes, proxyNodes],
  )

  // Zero-rerender dimmedIds across provenance, lenses, and spatial modes.
  const dimmedIds = useMemo<ReadonlySet<string> | undefined>(() => {
    const keepSet: ReadonlySet<string> | null = (() => {
      if (hoveredProvenance && hoveredProvenance.pathNodeIds.size > 0) {
        return hoveredProvenance.pathNodeIds
      }
      if (activeMode?.kind === 'gravity' && modeComputation.gravityGeometry) {
        return modeComputation.gravityGeometry.activeNodeIds
      }
      if (activeMode?.kind === 'ribbon' && modeComputation.ribbonActiveNodeIds) {
        return modeComputation.ribbonActiveNodeIds
      }
      if (
        activeMode?.kind === 'compare' &&
        !activeMode.hideUnrelated &&
        modeComputation.compareGeometry
      ) {
        return modeComputation.compareGeometry.activeIds
      }
      if (activeMode?.kind === 'corral' && modeComputation.corralGeometry) {
        return modeComputation.corralGeometry.activeIds
      }
      if (lensMatches && activeInspection === null) {
        if (activeMode?.kind === 'axis' && modeComputation.axisActiveIds) {
          const intersected = new Set<string>()
          for (const id of lensMatches.nodeIds) {
            if (modeComputation.axisActiveIds.has(id)) {
              intersected.add(id)
            }
          }
          return intersected
        }
        return lensMatches.nodeIds
      }
      if (activeMode?.kind === 'axis' && modeComputation.axisActiveIds) {
        return modeComputation.axisActiveIds
      }
      return null
    })()

    const explicitDimmed = modeComputation.sheetFilteredOutIds

    if (!keepSet && !explicitDimmed) return undefined

    const dimmed = new Set<string>()
    for (const node of visibleRealNodes) {
      if (keepSet && !keepSet.has(node.id) && !workingSetIds.has(node.id)) {
        dimmed.add(node.id)
      } else if (explicitDimmed?.has(node.id)) {
        dimmed.add(node.id)
      }
    }
    return dimmed.size > 0 ? dimmed : undefined
  }, [
    hoveredProvenance,
    activeMode,
    activeInspection,
    modeComputation.gravityGeometry,
    modeComputation.ribbonActiveNodeIds,
    modeComputation.compareGeometry,
    modeComputation.axisActiveIds,
    modeComputation.corralGeometry,
    modeComputation.sheetFilteredOutIds,
    lensMatches,
    visibleRealNodes,
    workingSetIds,
  ])

  // Forced highlighted edges (provenance beams + active ribbon edges).
  const forcedHighlightedEdgeIds = useMemo<ReadonlySet<string> | null>(() => {
    const hasProv = Boolean(hoveredProvenance?.pathEdgeIds.size)
    const hasRibbon = Boolean(modeComputation.ribbonActiveEdgeIds?.size)
    if (!hasProv && !hasRibbon) return null
    const merged = new Set<string>()
    if (hoveredProvenance) {
      for (const id of hoveredProvenance.pathEdgeIds) merged.add(id)
    }
    if (modeComputation.ribbonActiveEdgeIds) {
      for (const id of modeComputation.ribbonActiveEdgeIds) merged.add(id)
    }
    return merged
  }, [hoveredProvenance, modeComputation.ribbonActiveEdgeIds])

  // Node micro-badges & missing-property danger notches.
  const { nodeBadges, missingNotchIds } = useMemo(() => {
    const badges = new Map<string, string>()
    if (lensMatches) {
      for (const [id, text] of lensMatches.badges) badges.set(id, text)
    }
    if (modeComputation.corralGeometry) {
      for (const [id, text] of modeComputation.corralGeometry.badges) {
        badges.set(id, text)
      }
    }
    const notches =
      modeComputation.corralGeometry &&
      modeComputation.corralGeometry.missingNotchIds.size > 0
        ? modeComputation.corralGeometry.missingNotchIds
        : null
    return {
      nodeBadges: badges.size > 0 ? badges : null,
      missingNotchIds: notches,
    }
  }, [lensMatches, modeComputation.corralGeometry])

  // Row anchor resolver for hit-testing (`findEdgeAt`, using store positions).
  const rowAnchorYForHitTest = useCallback<RowAnchorY>(
    (nodeId, edgeId) => {
      const offsetY = rowAnchorsRef.current.get(nodeId)?.get(edgeId)
      if (offsetY === undefined) return undefined
      const node = store
        .getState()
        .graph.document.nodes.find((n) => n.id === nodeId)
      return node ? node.y + offsetY : undefined
    },
    [store],
  )

  // Axis lane lookup helper (shared by drag preview, drag-to-mutate, double-click, and ghost slot drop).
  const getAxisLaneAt = useCallback(
    (point: Point): AxisLaneDropTarget | null => {
      const geom = modeComputation.axisGeometry
      if (!geom) return null
      const lane =
        geom.lanes.find((candidate) => contains(candidate.rect, point)) ??
        geom.lanes.find(
          (candidate) =>
            point.x >= candidate.rect.x &&
            point.x <= candidate.rect.x + candidate.rect.width &&
            point.y >= candidate.rect.y - 32 &&
            point.y <= candidate.rect.y + candidate.rect.height + 80,
        )
      if (!lane) return null
      return {
        entityType: geom.entityType,
        propertyKey: geom.propertyKey,
        value: lane.value,
      }
    },
    [modeComputation.axisGeometry],
  )

  // Drag lifecycle: Axis counterfactual delta preview + Drag-to-Mutate on drop.
  const onItemDragStart = useEventCallback((id: string) => {
    if (isProxyNodeId(id)) return
    playSound('lift')
    draggingNodeIdRef.current = id
    if (
      unfoldedNodeId &&
      unfoldedNodeId !== id &&
      focusSnapshotRef.current
    ) {
      focusSnapshotRef.current.positions.delete(id)
    }
    canvasRef.current?.requestDraw()
  })

  const onScreenPointerMove = useEventCallback(
    (world: Point | null, screen: Point | null) => {
      lastWorldPointRef.current = world
      lastScreenPointRef.current = screen

      let needsDraw = false
      if (isXHeldRef.current) {
        apertureRef.current = world
          ? { center: world, halfSize: apertureHalfSizeRef.current }
          : null
        needsDraw = true
      }

      const dragId = draggingNodeIdRef.current
      if (
        dragId &&
        activeMode?.kind === 'axis' &&
        modeComputation.axisGeometry &&
        world
      ) {
        const geom = modeComputation.axisGeometry
        const targetLane =
          geom.lanes.find((l) => contains(l.rect, world)) ??
          geom.lanes.find(
            (l) =>
              world.x >= l.rect.x &&
              world.x <= l.rect.x + l.rect.width &&
              world.y >= l.rect.y - 32 &&
              world.y <= l.rect.y + l.rect.height + 80,
          )
        const draggedNode = store
          .getState()
          .graph.document.nodes.find((n) => n.id === dragId)
        let deltaValue: number | undefined
        let sampleRaw: string | undefined
        if (draggedNode && isEntityNode(draggedNode)) {
          const stats = getTypePropertyStats(
            store.getState().graph.document,
            geom.entityType,
          )
          const aggStat =
            stats.find((s) => s.isCurrency && s.key !== geom.propertyKey) ??
            stats.find(
              (s) =>
                s.isNumeric &&
                s.coverage >= 0.5 &&
                s.key !== geom.propertyKey &&
                s.key.toLowerCase() !== 'year',
            )
          if (aggStat) {
            const raw = getEntityProperty(draggedNode, aggStat.key)
            if (raw) {
              const parsed = parsePropertyNumber(raw)
              if (parsed !== null) {
                deltaValue = parsed
                sampleRaw = raw
              }
            }
          }
        }
        axisDragPreviewRef.current = {
          nodeId: dragId,
          targetLaneKey: targetLane?.key ?? null,
          deltaValue,
          sampleRaw,
        }
        needsDraw = true
      }

      if (
        effectiveSheetHeaders?.length ||
        modeComputation.pivotGeometry ||
        modeComputation.ribbonGeometry ||
        modeComputation.corralGeometry ||
        selectedIds.length === 1 ||
        unfoldedNodeId !== null ||
        workingSetIds.size > 0 ||
        hygieneIds !== null ||
        modeComputation.gravityMatchIds !== null
      ) {
        needsDraw = true
      }

      if (needsDraw) {
        canvasRef.current?.requestDraw()
      }
    },
  )

  const onItemDragEnd = useEventCallback(
    (id: string, worldPoint: Point, _screenPoint: Point) => {
      draggingNodeIdRef.current = null
      axisDragPreviewRef.current = null

      if (isProxyNodeId(id)) return
      playSound('drop')

      const { selection: curSelection } = store.getState().graph
      const selIds = getSelectedNodeIds(curSelection)
      const affectedIds = selIds.includes(id) ? selIds : [id]

      if (activeMode?.kind === 'axis' && modeComputation.axisGeometry) {
        const lane = getAxisLaneAt(worldPoint)
        if (lane) {
          if (lane.value === null) {
            for (const nid of affectedIds) {
              run(ops.removeEntityProperty(nid, lane.propertyKey))
            }
          } else {
            run(ops.batchSetProperty(affectedIds, lane.propertyKey, lane.value))
          }
        }
      } else if (
        activeMode?.kind === 'sheet' &&
        activeMode.groupBy &&
        modeComputation.sheetHeaders
      ) {
        const unfoldedHeader = modeComputation.sheetHeaders.find(
          (h) => h.entityType === activeMode.entityType && h.isUnfolded,
        )
        const band = unfoldedHeader?.bands?.find((b) =>
          contains(b.rect, worldPoint),
        )
        if (band) {
          if (band.value === null) {
            for (const nid of affectedIds) {
              run(ops.removeEntityProperty(nid, activeMode.groupBy))
            }
          } else {
            run(
              ops.batchSetProperty(affectedIds, activeMode.groupBy, band.value),
            )
          }
        }
      } else if (
        activeMode?.kind === 'pivot' &&
        activeMode.mode === 'card-grid' &&
        modeComputation.pivotGeometry
      ) {
        const geom = modeComputation.pivotGeometry
        const col = geom.cols.find(
          (c) => worldPoint.x >= c.x && worldPoint.x <= c.x + c.width,
        )
        const row = geom.rows.find(
          (r) => worldPoint.y >= r.y && worldPoint.y <= r.y + r.height,
        )
        if (col && activeMode.colKey && !activeMode.colKey.includes('.')) {
          if (col.key === 'Unset') {
            for (const nid of affectedIds) {
              run(ops.removeEntityProperty(nid, activeMode.colKey))
            }
          } else {
            run(ops.batchSetProperty(affectedIds, activeMode.colKey, col.key))
          }
        }
        if (row && activeMode.rowKey && !activeMode.rowKey.includes('.')) {
          if (row.key === 'Unset') {
            for (const nid of affectedIds) {
              run(ops.removeEntityProperty(nid, activeMode.rowKey))
            }
          } else {
            run(ops.batchSetProperty(affectedIds, activeMode.rowKey, row.key))
          }
        }
      } else if (
        activeMode?.kind === 'corral' &&
        activeMode.tab === 'missing' &&
        modeComputation.corralGeometry
      ) {
        const targetZone = modeComputation.corralGeometry.zones.find(
          (z) =>
            !z.isCorral &&
            z.propertyKey &&
            z.propertyValue !== undefined &&
            contains(z.rect, worldPoint),
        )
        if (targetZone?.propertyKey && targetZone.propertyValue !== undefined) {
          run(
            ops.batchSetProperty(
              affectedIds,
              targetZone.propertyKey,
              targetZone.propertyValue,
            ),
          )
        }
      } else if (
        activeMode?.kind === 'gravity' &&
        modeComputation.gravityGeometry
      ) {
        const inside = contains(
          modeComputation.gravityGeometry.frameRect,
          worldPoint,
        )
        useExploreStore.getState().setActiveMode((prev) => {
          if (prev?.kind !== 'gravity') return prev
          const pinned = new Set(prev.pinnedIds)
          const excluded = new Set(prev.excludedIds)
          for (const nid of affectedIds) {
            if (inside) {
              pinned.add(nid)
              excluded.delete(nid)
            } else {
              excluded.add(nid)
              pinned.delete(nid)
            }
          }
          return { ...prev, pinnedIds: pinned, excludedIds: excluded }
        })
      }

      canvasRef.current?.requestDraw()
    },
  )

  // World & Screen Hit Dispatch
  const onScreenClick = useEventCallback(
    (screen: Point, world: Point, additive: boolean): boolean => {
      const hits = hitRegistryRef.current

      // 1. Screen-space targets first (Portal Chips & Peripheral Bearing Ticks)
      const screenHit = hits.findScreenAt(screen)
      if (screenHit) {
        if (screenHit.kind === 'portal-chip') {
          useExploreStore.getState().pullProxy(screenHit.nodeId)
          syncProxyViewport()
          return true
        }
        if (screenHit.kind === 'bearing-tick') {
          if (isAltHeldRef.current || additive) {
            useExploreStore.getState().pullProxy(screenHit.nodeId)
            syncProxyViewport()
          } else {
            run(ops.selectNodes([screenHit.nodeId]))
            onRevealNode(screenHit.nodeId)
          }
          return true
        }
      }

      // 2. World-space chrome targets
      const worldHit = hits.findWorldAt(world)
      if (!worldHit) return false

      const explore = useExploreStore.getState()
      switch (worldHit.kind) {
        case 'edit-entity-type':
          setTypeEditor({ entityType: worldHit.entityType, anchorPoint: screen })
          return true

        case 'sheet-toggle': {
          if (
            explore.activeMode?.kind === 'sheet' &&
            explore.activeMode.entityType === worldHit.entityType
          ) {
            explore.selectView(GRAPH_VIEW_ID)
          } else {
            explore.openOrSelectSheetView(
              worldHit.entityType,
              getEntityTypeLabel(map, worldHit.entityType),
              getEntityTypeConfig(map.entityTypes, worldHit.entityType)?.defaultGroupBy,
            )
          }
          return true
        }

        case 'sheet-sort': {
          if (!explore.activeMode) {
            explore.updateActiveViewSpec((spec) => {
              if (spec.kind !== 'graph') return spec
              const sort = spec.columns?.[worldHit.entityType]?.sort
              const dir = sort?.key === worldHit.key && sort.dir === 'asc' ? 'desc' : 'asc'
              return updateGraphColumn(spec, worldHit.entityType, { sort: { key: worldHit.key, dir } })
            })
            return true
          }
          explore.setActiveMode((prev) => {
            if (prev?.kind !== 'sheet' || prev.entityType !== worldHit.entityType) {
              return prev
            }
            const nextDir =
              prev.sortKey === worldHit.key && prev.sortDir === 'asc'
                ? 'desc'
                : 'asc'
            return { ...prev, sortKey: worldHit.key, sortDir: nextDir }
          })
          return true
        }

        case 'sheet-action': {
          if (worldHit.action === 'rollup') {
            setRollupPopover({
              entityType: worldHit.entityType,
              anchorPoint: screen,
            })
            return true
          }
          if (worldHit.action === 'align') {
            explore.setActiveMode((prev) =>
              prev?.kind === 'sheet'
                ? { ...prev, alignNeighbors: !prev.alignNeighbors }
                : prev,
            )
            return true
          }
          if (worldHit.action === 'group') {
            const doc = store.getState().graph.document
            const stats = getTypePropertyStats(doc, worldHit.entityType).filter(
              (s) =>
                !s.isCurrency &&
                s.distinctValues.length >= 2 &&
                s.distinctValues.length <= 12,
            )
            const keys = stats.map((s) => s.key)
            explore.setActiveMode((prev) => {
              if (prev?.kind !== 'sheet') return prev
              if (keys.length === 0) return { ...prev, groupBy: null }
              const idx = prev.groupBy ? keys.indexOf(prev.groupBy) : -1
              const nextKey =
                idx === -1
                  ? keys[0]
                  : idx + 1 < keys.length
                    ? keys[idx + 1]
                    : null
              return { ...prev, groupBy: nextKey }
            })
            return true
          }
          if (worldHit.action === 'filter') {
            explore.openCommand('search')
            return true
          }
          return false
        }

        case 'pivot-cell': {
          if (worldHit.isEmpty && worldHit.rowNodeId && worldHit.colNodeId) {
            setMatrixConnect({
              fromNodeId: worldHit.rowNodeId,
              toNodeId: worldHit.colNodeId,
              anchorPoint: screen,
            })
            return true
          }
          const cell = modeComputation.pivotGeometry?.cells.get(
            `${worldHit.rowKey}::${worldHit.colKey}`,
          )
          if (cell && cell.edgeIds.length > 0) {
            run(ops.clickSelect({ kind: 'edge', id: cell.edgeIds[0] }))
            return true
          }
          if (worldHit.rowNodeId && worldHit.colNodeId) {
            run(
              ops.clickSelect(
                selectionOf([worldHit.rowNodeId, worldHit.colNodeId]),
              ),
            )
            return true
          }
          return false
        }

        case 'corral-rescue': {
          run(ops.connectNodes(worldHit.fromId, worldHit.toId, worldHit.verb))
          return true
        }

        case 'ribbon-expand': {
          const doc = store.getState().graph.document
          const neighbors = new Set<string>()
          for (const edge of doc.edges) {
            if (edge.from.nodeId === worldHit.nodeId) {
              neighbors.add(edge.to.nodeId)
            } else if (edge.to.nodeId === worldHit.nodeId) {
              neighbors.add(edge.from.nodeId)
            }
          }
          if (neighbors.size > 0) {
            explore.setActiveMode((prev) => {
              if (prev?.kind !== 'ribbon') return prev
              const nextExtra = new Set(prev.extraNodeIds)
              for (const id of neighbors) nextExtra.add(id)
              return { ...prev, extraNodeIds: nextExtra }
            })
          }
          return true
        }
      }
    },
  )

  // Build world-chrome scene snapshot for `drawWorldUnderlay` / `drawWorldOverlay`.
  const buildWorldChromeScene = useCallback(
    (placedDoc: MindMapDocument): WorldChromeScene => {
      const sheetSortBy =
        activeMode?.kind === 'sheet' && activeMode.sortKey
          ? new Map([
              [
                activeMode.entityType,
                { key: activeMode.sortKey, dir: activeMode.sortDir },
              ],
            ])
          : modeComputation.homeSort
      const sheetGroupBy =
        activeMode?.kind === 'sheet' && activeMode.groupBy
          ? new Map([[activeMode.entityType, activeMode.groupBy]])
          : undefined

      return {
        document: placedDoc,
        heightOf,
        widthOf,
        hoveredWorldPoint: lastWorldPointRef.current,
        editableHeaders: activeMode === null,
        sheetHeaders: effectiveSheetHeaders,
        sheetSortBy,
        sheetGroupBy,
        sheetAlignNeighbors:
          activeMode?.kind === 'sheet' ? activeMode.alignNeighbors : false,
        sheetFilterActive:
          activeMode?.kind === 'sheet' &&
          activeMode.filterQuery.trim().length > 0,
        axisGeometry: modeComputation.axisGeometry,
        dragPreview: axisDragPreviewRef.current,
        gravityGeometry: modeComputation.gravityGeometry,
        compareGeometry: modeComputation.compareGeometry,
        pivotGeometry: modeComputation.pivotGeometry,
        ribbonGeometry: modeComputation.ribbonGeometry,
        originPositions:
          activeMode?.kind === 'ribbon' && activeMode.isUnrolled
            ? (focusSnapshotRef.current?.positions ?? null)
            : null,
        corralGeometry: modeComputation.corralGeometry,
        summonFootprints,
        ghostSlot: ghostSlotRef.current,
        provenanceBadges: hoveredProvenance?.badges ?? null,
        nodeBadges,
        missingNotchIds,
        workingSetIds: workingSetIds.size > 0 ? workingSetIds : null,
      }
    },
    [
      activeMode,
      heightOf,
      widthOf,
      effectiveSheetHeaders,
      modeComputation.homeSort,
      modeComputation.axisGeometry,
      modeComputation.gravityGeometry,
      modeComputation.compareGeometry,
      modeComputation.pivotGeometry,
      modeComputation.ribbonGeometry,
      modeComputation.corralGeometry,
      focusSnapshotRef,
      summonFootprints,
      ghostSlotRef,
      hoveredProvenance,
      nodeBadges,
      missingNotchIds,
      workingSetIds,
    ],
  )

  // Build screen-chrome scene snapshot for `drawScreenChrome`.
  const buildScreenChromeScene = useCallback(
    (placedDoc: MindMapDocument): ScreenChromeScene => {
      const focalNodeId =
        unfoldedNodeId ?? (selectedIds.length === 1 ? selectedIds[0] : null)
      return {
        document: placedDoc,
        heightOf,
        widthOf,
        focalNodeId,
        hiddenEdgeLabels: effectiveHiddenEdgeLabels,
        matchIds: modeComputation.gravityMatchIds,
        workingSetIds: workingSetIds.size > 0 ? workingSetIds : null,
        hygieneIds,
        hoveredScreenPoint: lastScreenPointRef.current,
        pulledProxyIds,
      }
    },
    [
      unfoldedNodeId,
      selectedIds,
      heightOf,
      widthOf,
      effectiveHiddenEdgeLabels,
      modeComputation.gravityMatchIds,
      workingSetIds,
      hygieneIds,
      pulledProxyIds,
    ],
  )

  // Build rowAnchorY for a `drawEdges` pass using live `getPosition` coordinates.
  const createLiveRowAnchorY = useCallback(
    (nodeById: ReadonlyMap<string, MindMapNode>, getPosition: GetPosition): RowAnchorY =>
      (nodeId, edgeId) => {
        const offsetY = rowAnchorsRef.current.get(nodeId)?.get(edgeId)
        if (offsetY === undefined) return undefined
        const node = nodeById.get(nodeId)
        if (!node) return undefined
        return getPosition(node).y + offsetY
      },
    [],
  )

  // Resolved edge curtain mode and live drag-tension active nodes.
  const resolvedCurtainMode = resolveCurtainMode(curtainMode, map.edges.length)
  const getDragActiveNodeIds = useCallback((): ReadonlySet<string> | null => {
    const dragId = draggingNodeIdRef.current
    return dragId ? new Set([dragId]) : null
  }, [])

  // Sheet rollup add/remove handlers for the controlled `RollupPopover`.
  const activeSheetRollups = useMemo(
    () => (activeMode?.kind === 'sheet' ? activeMode.rollups : []),
    [activeMode],
  )
  const handleAddRollup = useCallback(
    (spec: (typeof activeSheetRollups)[number]) => {
      useExploreStore.getState().setActiveMode((prev) =>
        prev?.kind === 'sheet'
          ? { ...prev, rollups: [...prev.rollups, spec] }
          : prev,
      )
    },
    [],
  )
  const handleRemoveRollup = useCallback((id: string) => {
    useExploreStore.getState().setActiveMode((prev) =>
      prev?.kind === 'sheet'
        ? { ...prev, rollups: prev.rollups.filter((r) => r.id !== id) }
        : prev,
    )
  }, [])

  return {
    canvasItems,
    visibleRealNodes,
    visibleNodeIds,
    dimmedIds,
    positionOverrides,
    widthOf,
    rowAnchorYForHitTest,
    createLiveRowAnchorY,
    handleRowAnchorsChange,
    hitRegistryRef,
    apertureRef,
    reducedMotionRef,
    resolvedCurtainMode,
    edgeLabelMode,
    semanticEdgeStyles,
    hiddenEdgeLabels: effectiveHiddenEdgeLabels,
    forcedHighlightedEdgeIds,
    getDragActiveNodeIds,
    compareBottomPortNodeIds: modeComputation.compareBottomPortNodeIds,
    timelineArcNodeIds: modeComputation.timelineArcNodeIds,
    sheetColumns: modeComputation.sheetColumns,
    sheetWidthByNodeId: modeComputation.sheetWidthByNodeId,
    compareKeys: modeComputation.compareGeometry?.compareKeys as
      | readonly CompareDiffKey[]
      | undefined,
    compareNodeIds:
      activeMode?.kind === 'compare' ? activeMode.nodeIds : undefined,
    buildWorldChromeScene,
    buildScreenChromeScene,
    getAxisLaneAt,
    onItemDragStart,
    onItemDragEnd,
    onScreenPointerMove,
    onScreenClick,
    syncProxyViewport,
    typeEditor,
    editingType: typeEditor
      ? getEntityTypeConfig(map.entityTypes, typeEditor.entityType)
      : undefined,
    setTypeEditor,
    rollupPopover,
    setRollupPopover,
    activeSheetRollups,
    handleAddRollup,
    handleRemoveRollup,
    matrixConnect,
    setMatrixConnect,
    isExploreLayoutActive: activeMode !== null || unfoldedNodeId !== null,
  }
}
