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
import { snapToGrid } from '../../canvas/grid'
import type { GetPosition } from '../../canvas/motion'
import type { CanvasHandle } from '../../canvas/types'
import type { Point, Rect } from '../../geometry'
import { boundsOf, contains, intersects } from '../../graph/geometry'
import { getNodeRect, type HeightOf, type WidthOf } from '../../graph/layout'
import {
  computeFloatingSatellites,
  computePartWatersPositions,
  findDropTargetGroupAt,
  findOwnerGroup,
  type GroupContainer,
} from '../../graph/layouts'
import { separateStack } from '../../graph/layouts/columns'
import {
  isEntityNode,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapNode,
  type NodeType,
} from '../../graph/model'
import { getEntityTypeConfig, getNodeSpec } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { computeArrangePositions } from '../../graph/operations/arrange'
import {
  placeBesideNeighbor,
  placeNodes,
  scopeDocument,
} from '../../graph/placement'
import {
  computeHygieneReport,
  getEntityProperty,
  getTopologyLensMatches,
  getTypePropertyStats,
  parsePropertyNumber,
} from '../../graph/queries'
import { getFocusedNodeId, getSelectedNodeIds, selectionOf } from '../../graph/state'
import { useEventCallback } from '../../hooks/use-event-callback'
import type { RowAnchorY } from '../edges/anchors'
import type { Aperture } from '../edges/layout-helpers'
import {
  getEntityTypeLabel,
  getSummonCandidates,
} from '../explore/explore-helpers'
import type { GroupMenuAnchor } from '../explore/GroupMenu'
import { createStageCamera } from '../explore/stage-camera'
import {
  computeCloudLayout,
  computeFocusLayout,
  computeFreeformFramesStage,
  computeHomeLayout,
  computeInspectionLayout,
  computeNeutralColumnHeaders,
  computeRibbonLayout,
  computeRibbonMembers,
  computeViewLayout,
  createCardSizeOf,
  serializeModeKey,
} from '../explore/stage-layout'
import type {
  CompareDiffKey,
  RowAnchorsChangeHandler,
  SheetRowColumn,
} from '../nodes/entity/types'
import { NODE_GUTTER } from '../nodes/gutter'
import type { ScreenChromeScene } from '../overlays/draw-screen-chrome'
import type {
  ActiveGroupDrag,
  AxisDragPreview,
  GhostSlotPreview,
  GroupDropPreview,
  SummonFootprint,
  WorldChromeScene,
} from '../overlays/draw-world-chrome'
import { createHitRegistry } from '../overlays/hit-registry'
import {
  GRAPH_VIEW_ID,
  getActiveView,
  isInspectionMode,
  updateGraphColumn,
  resolveCurtainMode,
  resolveGraphLayout,
  useExploreStore,
  viewSpecToExploreMode,
  type ExploreMode,
  type SheetExploreMode,
} from '../state/explore'
import { playSound } from '../sounds/player'
import { useSettings } from '../state/settings'
import { useGraph, useMindMapStore } from '../state/store'
import { useCollapsedCardHeights } from './use-collapsed-card-heights'

export const PROXY_ID_PREFIX = 'proxy:'

const UNFOLDED_CARD_WIDTH = 340
const UNFOLDED_CARD_MIN_HEIGHT = 320
const SUMMON_FAR_DISTANCE = 420
const SUMMON_SLOT_GAP = 180
const PROXY_RAIL_GAP = 72
const PROXY_STACK_GAP = 14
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

/** What's on the canvas, and where. Read this rather than the map's positions. */
export type Placement = {
  nodes: readonly MindMapNode[]
  byId: ReadonlyMap<string, MindMapNode>
  /** Bounds of the layout around the nodes, if there is one. */
  frameBounds: Rect | null
  widthOf: WidthOf
}

export type SatelliteMeta = {
  role: 'incoming' | 'outgoing' | 'walked'
  verb?: string
}

type ItemDrag = {
  id: string
  starts: ReadonlyMap<string, Point>
  positions: ReadonlyMap<string, Point> | null
  ownerGroupId: string | null
  locked: boolean
}

type GroupDrag = {
  groupId: string
  baseOffset: Point
  delta: Point
  nodeStarts: ReadonlyMap<string, Point>
}

type Options = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  /** Filled in with what's on the canvas, for code outside it. */
  placementRef: RefObject<Placement | null>
  onPlacementChange?: () => void
  ghostSlotRef: RefObject<GhostSlotPreview | null>
  onRevealNode: (nodeId: string) => void
}

/** Changes the Table view's setup, leaving any inspection above it open. */
function updateSheet(
  change: (
    config: Omit<SheetExploreMode, 'kind'>,
  ) => Partial<Omit<SheetExploreMode, 'kind'>>,
) {
  useExploreStore
    .getState()
    .updateActiveViewSpec((spec) =>
      spec.kind === 'sheet'
        ? { ...spec, config: { ...spec.config, ...change(spec.config) } }
        : spec,
    )
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

function hasAnyWritableDropTarget(
  groups: readonly GroupContainer[] | undefined,
): boolean {
  if (!groups?.length) return false
  for (const group of groups) {
    if (group.dropTarget) return true
    if (group.subGroups && hasAnyWritableDropTarget(group.subGroups)) {
      return true
    }
  }
  return false
}

/**
 * Master controller for all Always-Canvas-First exploration interactions:
 * where views and inspections place nodes, Patchbay row anchors,
 * Magnetic Summon Handshake, Telescope Pull proxies, Hold-X X-Ray Aperture,
 * Drag-to-Mutate + counterfactual Axis deltas, and canvas world/screen hits.
 *
 * Layouts never change the map. They place its nodes for display, on top of
 * each other: the view, then an inspection that has its own layout, then room
 * for an unfolded card, then the drag.
 */
export function useExploreController({
  canvasRef,
  heightOf,
  placementRef,
  onPlacementChange,
  ghostSlotRef,
  onRevealNode,
}: Options) {
  const store = useMindMapStore()
  const { run } = store.getState()

  const map = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)
  const editingId = useGraph((graph) => graph.editing?.id ?? null)
  const focusBehavior = useSettings((settings) => settings.focusBehavior)

  const activeMode = useExploreStore((s) => s.activeMode)
  const activeInspection = useExploreStore((s) => s.activeInspection)
  const applyViewFilterInInspection = useExploreStore(
    (s) => s.applyViewFilterInInspection,
  )
  const revealOverrideNodeIds = useExploreStore((s) => s.revealOverrideNodeIds)
  const unfoldedNodeId = useExploreStore((s) => s.unfoldedNodeId)
  const activeLens = useExploreStore((s) => s.activeLens)
  const soloGroupId = useExploreStore((s) => s.soloGroupId)
  const walkAnchor = useExploreStore((s) => s.walkAnchor)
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
  const [groupMenu, setGroupMenu] = useState<GroupMenuAnchor | null>(null)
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
  const groupDropPreviewRef = useRef<GroupDropPreview | null>(null)
  const groupDragRef = useRef<GroupDrag | null>(null)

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

  const activeView = useExploreStore(getActiveView)
  const arrangeLayout = useExploreStore((s) => s.arrangePreview?.layout)
  const viewSpec = activeView.spec
  const viewGrouping = activeView.grouping
  const viewMode = useMemo(() => {
    const mode = viewSpecToExploreMode(viewSpec)
    return isInspectionMode(mode) ? null : mode
  }, [viewSpec])

  const graphLayout =
    viewSpec.kind === 'graph'
      ? (arrangeLayout ?? resolveGraphLayout(viewSpec, map.entityTypes))
      : null
  const homeSpec =
    viewSpec.kind === 'graph' &&
    (viewSpec.groupingMode !== undefined || graphLayout === 'columns')
      ? viewSpec
      : null
  const isCloud =
    viewSpec.kind === 'graph' &&
    !viewSpec.groupingMode &&
    graphLayout === 'cloud' &&
    !arrangeLayout

  const focusedId =
    activeMode === null && !arrangeLayout
      ? getFocusedNodeId(selection, focusBehavior === 'relayout')
      : null

  // Filters apply before layouts, so counts and gaps match what's shown.
  const scopedDoc = useMemo(
    () =>
      scopeDocument(map, {
        hiddenTypes: effectiveHiddenTypes,
        hiddenEdgeLabels: effectiveHiddenEdgeLabels,
        hideUnconnected: effectiveHideUnconnected,
        revealedIds: revealOverrideNodeIds,
      }),
    [
      map,
      effectiveHiddenTypes,
      effectiveHiddenEdgeLabels,
      effectiveHideUnconnected,
      revealOverrideNodeIds,
    ],
  )

  /** Types whose cards show attributes, which makes them outgrow their slots. */
  const attributeTypes = useMemo(
    () =>
      new Set<NodeType>(
        map.entityTypes
          ?.filter((type) => type.collapsedAttributes !== undefined)
          .map(({ type }) => type),
      ),
    [map.entityTypes],
  )
  const cardHeights = useCollapsedCardHeights({
    heightOf,
    nodes: map.nodes,
    unfoldedNodeId,
    enabled:
      homeSpec !== null ||
      isCloud ||
      activeMode !== null ||
      focusedId !== null ||
      unfoldedNodeId !== null ||
      arrangeLayout !== undefined ||
      attributeTypes.size > 0,
  })
  const collapsedHeightOf = useCallback<HeightOf>(
    (id) => cardHeights.collapsed.get(id),
    [cardHeights.collapsed],
  )

  /** The view's own layout, or null when nodes are where the user put them. */
  const base = useMemo(() => {
    if (homeSpec) {
      return computeHomeLayout(scopedDoc, homeSpec, collapsedHeightOf, viewGrouping)
    }
    if (isCloud) return computeCloudLayout(scopedDoc, collapsedHeightOf)
    if (viewMode) {
      return computeViewLayout(scopedDoc, viewMode, collapsedHeightOf, viewGrouping)
    }
    if (viewSpec.kind === 'graph' && viewGrouping.frames?.length && !arrangeLayout) {
      return computeFreeformFramesStage(scopedDoc, viewGrouping, collapsedHeightOf)
    }
    return null
  }, [
    scopedDoc,
    homeSpec,
    isCloud,
    viewMode,
    viewSpec.kind,
    viewGrouping,
    arrangeLayout,
    collapsedHeightOf,
  ])

  const [isFreeDragging, setIsFreeDragging] = useState(false)
  /** Differences from the map's own positions while no layout is active. */
  const freePositions = useMemo(() => {
    if (homeSpec || isCloud || viewMode) return null
    if (arrangeLayout) {
      return computeArrangePositions(map, arrangeLayout, collapsedHeightOf)
    }
    if (isFreeDragging || !attributeTypes.size) return null
    const sizeOf = createCardSizeOf(scopedDoc, collapsedHeightOf)
    const positions = new Map<string, Point>()
    for (const type of attributeTypes) {
      const stack = scopedDoc.nodes.filter((node) => node.type === type)
      for (const [id, point] of separateStack(stack, sizeOf)) {
        positions.set(id, point)
      }
    }
    return positions.size ? positions : null
  }, [
    homeSpec,
    isCloud,
    viewMode,
    arrangeLayout,
    map,
    collapsedHeightOf,
    isFreeDragging,
    attributeTypes,
    scopedDoc,
  ])

  /** Where nodes are before an inspection or focus moves them. */
  const baseDoc = useMemo<MindMapDocument>(
    () => ({
      ...scopedDoc,
      nodes: [...placeNodes(scopedDoc.nodes, base?.positions ?? freePositions)],
    }),
    [scopedDoc, base, freePositions],
  )

  const ribbon = useMemo(
    () =>
      activeInspection?.kind === 'ribbon'
        ? computeRibbonMembers(scopedDoc, activeInspection)
        : null,
    [scopedDoc, activeInspection],
  )
  const hygieneReport = useMemo(
    () =>
      activeInspection?.kind === 'corral' ? computeHygieneReport(map) : undefined,
    [activeInspection?.kind, map],
  )

  /**
   * A layout that replaces the view's while it's open. Trace and Paths don't
   * have one until they're unrolled, so the view stays as it is under them.
   */
  const stage = useMemo(() => {
    if (activeInspection?.kind === 'ribbon') {
      return activeInspection.isUnrolled && ribbon
        ? computeRibbonLayout(baseDoc, activeInspection, ribbon, collapsedHeightOf)
        : null
    }
    if (activeInspection) {
      return computeInspectionLayout(
        scopedDoc,
        activeInspection,
        collapsedHeightOf,
        hygieneReport,
      )
    }
    const focusNode =
      focusedId && baseDoc.nodes.find(({ id }) => id === focusedId)
    return focusNode
      ? computeFocusLayout(baseDoc, focusNode, collapsedHeightOf)
      : null
  }, [
    activeInspection,
    ribbon,
    baseDoc,
    scopedDoc,
    collapsedHeightOf,
    hygieneReport,
    focusedId,
  ])

  const layout = stage ?? base
  /** The mode that places nodes, which isn't `activeMode` for a folded ribbon. */
  const layoutMode: ExploreMode = stage ? activeInspection : viewMode
  const isFreeformWithFrames =
    viewSpec.kind === 'graph' &&
    !homeSpec &&
    !isCloud &&
    !arrangeLayout &&
    !stage &&
    Boolean(viewGrouping.frames?.length)
  /** Whether ungrouped nodes are where the user puts them, so dragging moves them. */
  const isFreeform =
    (layout === null || isFreeformWithFrames) &&
    !arrangeLayout &&
    viewMode === null &&
    !stage

  // Sync top-level Group containers to the explore store for the Left Vertical Group Rail.
  const stageGroups = useMemo(
    () =>
      (layout?.groups ?? []).map((g) => ({
        id: g.id,
        label: g.label,
        count: g.count,
        ...(g.summary ? { summary: g.summary } : {}),
        rect: g.rect,
        nodeIds: g.nodeIds,
        ...(g.entityType ? { entityType: g.entityType } : {}),
        isDirty: g.isDirty,
      })),
    [layout?.groups],
  )
  useLayoutEffect(() => {
    useExploreStore.getState().setStageGroups(stageGroups)
  }, [stageGroups])

  // Clear soloGroupId if its group disappears.
  useEffect(() => {
    if (soloGroupId && !stageGroups.some((g) => g.id === soloGroupId)) {
      useExploreStore.getState().setSoloGroupId(null)
    }
  }, [soloGroupId, stageGroups])

  // Nodes that aren't part of the layout are left out rather than moved aside.
  const visibleMapNodes = useMemo(() => {
    if (!layout && scopedDoc === map) return map.nodes
    const scopedIds = new Set(scopedDoc.nodes.map(({ id }) => id))
    return map.nodes.filter(
      ({ id }) =>
        id === editingId ||
        (scopedIds.has(id) && (!layout || layout.positions.has(id))),
    )
  }, [layout, scopedDoc, map, editingId])
  const visibleNodeIds = useMemo<ReadonlySet<string> | null>(
    () =>
      visibleMapNodes.length === map.nodes.length
        ? null
        : new Set(visibleMapNodes.map(({ id }) => id)),
    [visibleMapNodes, map.nodes],
  )
  const settledNodes = useMemo(() => {
    const positions = layout?.positions ?? freePositions
    const edited =
      layout && !layout.positions.has(editingId ?? '')
        ? visibleMapNodes.find(({ id }) => id === editingId)
        : undefined
    return placeNodes(
      visibleMapNodes,
      positions,
      edited && layout
        ? new Map([
            [edited.id, placeBesideNeighbor(map, edited, layout.positions)],
          ])
        : null,
    )
  }, [layout, freePositions, visibleMapNodes, editingId, map])

  const unfoldedRect = useMemo<Rect | null>(() => {
    const node = settledNodes.find(({ id }) => id === unfoldedNodeId)
    return node
      ? {
          x: node.x,
          y: node.y,
          width: UNFOLDED_CARD_WIDTH,
          height: Math.max(cardHeights.unfolded ?? 0, UNFOLDED_CARD_MIN_HEIGHT),
        }
      : null
  }, [settledNodes, unfoldedNodeId, cardHeights.unfolded])

  /** Nodes where they come to rest, unless they're dragged or summoned. */
  const primaryVisibleNodes = useMemo(() => {
    if (!unfoldedNodeId || !unfoldedRect) return settledNodes
    const cardSizeOf = createCardSizeOf(scopedDoc, collapsedHeightOf)
    const parted = computePartWatersPositions(
      { ...scopedDoc, nodes: [...settledNodes] },
      unfoldedNodeId,
      unfoldedRect,
      (node) => {
        const size = cardSizeOf(node)
        const width = layout?.widthByNodeId?.get(node.id) ?? size.width
        return { ...size, width }
      },
    )
    return placeNodes(settledNodes, parted)
  }, [
    unfoldedNodeId,
    unfoldedRect,
    settledNodes,
    scopedDoc,
    collapsedHeightOf,
    layout,
  ])

  const selectedIds = useMemo(() => getSelectedNodeIds(selection), [selection])

  // Floating Connected Nodes on Selection (incoming left, outgoing right) + walk-in-place.
  const { floatingNodes, satelliteMetaById, satelliteIds } = useMemo(() => {
    const emptyMeta = new Map<string, SatelliteMeta>()
    const emptyIds = new Set<string>()
    if (selectedIds.length !== 1 || activeInspection !== null) {
      return {
        floatingNodes: [] as MindMapNode[],
        satelliteMetaById: emptyMeta,
        satelliteIds: emptyIds,
      }
    }

    const primaryById = new Map(primaryVisibleNodes.map((n) => [n.id, n]))
    const primaryIds = new Set(primaryById.keys())
    if (primaryIds.size >= map.nodes.length) {
      return {
        floatingNodes: [] as MindMapNode[],
        satelliteMetaById: emptyMeta,
        satelliteIds: emptyIds,
      }
    }

    const selId = selectedIds[0]
    const cardSizeOf = createCardSizeOf(map, collapsedHeightOf)
    const isWalkedAnchor =
      walkAnchor !== null &&
      walkAnchor.nodeId === selId &&
      !primaryIds.has(selId)

    let anchorNode: MindMapNode | undefined
    let anchorRect: Rect | undefined
    if (isWalkedAnchor) {
      const raw = map.nodes.find((n) => n.id === selId)
      if (raw) {
        const size = cardSizeOf(raw)
        anchorNode = { ...raw, x: walkAnchor.position.x, y: walkAnchor.position.y }
        anchorRect = {
          x: walkAnchor.position.x,
          y: walkAnchor.position.y,
          width: size.width,
          height: size.height,
        }
      }
    } else {
      const primary = primaryById.get(selId)
      if (primary) {
        const size = cardSizeOf(primary)
        const width =
          unfoldedNodeId === primary.id
            ? UNFOLDED_CARD_WIDTH
            : (layout?.widthByNodeId?.get(primary.id) ?? size.width)
        anchorNode = primary
        anchorRect = {
          x: primary.x,
          y: primary.y,
          width,
          height: size.height,
        }
      }
    }

    if (!anchorNode || !anchorRect) {
      return {
        floatingNodes: [] as MindMapNode[],
        satelliteMetaById: emptyMeta,
        satelliteIds: emptyIds,
      }
    }

    const satResult = computeFloatingSatellites(
      map,
      anchorNode.id,
      anchorRect,
      primaryIds,
      cardSizeOf,
      effectiveHiddenEdgeLabels,
    )

    const resultNodes: MindMapNode[] = []
    if (isWalkedAnchor) {
      resultNodes.push(anchorNode)
      emptyMeta.set(anchorNode.id, { role: 'walked' })
      emptyIds.add(anchorNode.id)
    }

    for (const sat of satResult.satellites) {
      if (primaryIds.has(sat.node.id) || emptyIds.has(sat.node.id)) continue
      resultNodes.push({
        ...sat.node,
        x: sat.position.x,
        y: sat.position.y,
      })
      emptyMeta.set(sat.node.id, { role: sat.role, verb: sat.verb })
      emptyIds.add(sat.node.id)
    }

    return {
      floatingNodes: resultNodes,
      satelliteMetaById: emptyMeta,
      satelliteIds: emptyIds,
    }
  }, [
    selectedIds,
    activeInspection,
    primaryVisibleNodes,
    map,
    collapsedHeightOf,
    walkAnchor,
    unfoldedNodeId,
    layout,
    effectiveHiddenEdgeLabels,
  ])

  // Clear stale walkAnchor whenever selection leaves the walked node.
  useEffect(() => {
    if (!walkAnchor) return
    if (selectedIds.length !== 1 || selectedIds[0] !== walkAnchor.nodeId) {
      useExploreStore.getState().setWalkAnchor(null)
    }
  }, [walkAnchor, selectedIds])

  const visibleRealNodes = useMemo(
    () =>
      floatingNodes.length > 0
        ? [...primaryVisibleNodes, ...floatingNodes]
        : primaryVisibleNodes,
    [primaryVisibleNodes, floatingNodes],
  )

  const getSheetColumnsForNode = useCallback(
    (nodeId: string, nodeType: NodeType): readonly SheetRowColumn[] | undefined => {
      if (satelliteIds.has(nodeId)) return undefined
      return (
        layout?.sheetColumnsByNodeId?.get(nodeId) ??
        layout?.sheetColumns?.get(nodeType)
      )
    },
    [layout, satelliteIds],
  )
  // Pure planned width lookup (safe during render / useMemo, zero ref reads).
  const plannedWidthOf = useCallback<WidthOf>(
    (id) =>
      unfoldedNodeId === id
        ? UNFOLDED_CARD_WIDTH
        : layout?.widthByNodeId?.get(id),
    [unfoldedNodeId, layout],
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

  // Collapsed column headers above nodes the user has lined up by type.
  const neutralSheetHeaders = useMemo(() => {
    if (layout || viewMode) return undefined
    const headers = computeNeutralColumnHeaders(
      baseDoc,
      createCardSizeOf(baseDoc, collapsedHeightOf),
    )
    return headers.length > 0 ? headers : undefined
  }, [layout, viewMode, baseDoc, collapsedHeightOf])

  const effectiveSheetHeaders = layout?.sheetHeaders ?? neutralSheetHeaders

  // The camera follows layouts as they open and close.
  const [stageCamera] = useState(createStageCamera)
  const frameRef = useRef(0)
  const framingRef = useRef({ layoutBounds: null as Rect | null, unfoldedRect })
  useLayoutEffect(() => {
    const freeformRects =
      graphLayout === 'freeform'
        ? settledNodes.map((node) => getNodeRect(node, collapsedHeightOf))
        : []
    framingRef.current = {
      layoutBounds: layout
        ? layout.frameBounds
        : freeformRects.length
          ? boundsOf(freeformRects)
          : null,
      unfoldedRect,
    }
  }, [layout, unfoldedRect, graphLayout, settledNodes, collapsedHeightOf])
  /** Waits for cards to be measured, so it frames their final placement. */
  const scheduleFraming = useCallback(
    (target: 'layout' | 'unfold') => {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = requestAnimationFrame(() => {
        const { layoutBounds, unfoldedRect: card } = framingRef.current
        if (target === 'layout') {
          if (layoutBounds) canvasRef.current?.fit(layoutBounds)
        } else if (card) {
          canvasRef.current?.reveal({
            x: card.x - 24,
            y: card.y - 24,
            width: card.width + 48,
            height: card.height + 48,
          })
        }
      })
    },
    [canvasRef],
  )
  useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

  const viewKey = viewMode && `${activeView.id}|${serializeModeKey(viewMode)}`
  const stageKey =
    stage &&
    (activeInspection
      ? serializeModeKey(activeInspection)
      : `focus|${focusedId}`)
  const unfoldKey = unfoldedRect && unfoldedNodeId
  useLayoutEffect(() => {
    const move = stageCamera.update(
      { view: viewKey, stage: stageKey, unfold: unfoldKey },
      canvasRef.current?.getCamera() ?? null,
    )
    if (move?.kind === 'frame') {
      scheduleFraming(move.level === 'unfold' ? 'unfold' : 'layout')
    } else if (move) {
      cancelAnimationFrame(frameRef.current)
      canvasRef.current?.glideTo(move.camera)
    }
  }, [stageCamera, viewKey, stageKey, unfoldKey, canvasRef, scheduleFraming])

  // Graph layouts are framed when their setup changes, not when coming back.
  const homeFrameKey = !homeSpec
    ? isCloud
      ? JSON.stringify(['cloud', ...hiddenTypes])
      : graphLayout
    : JSON.stringify([
      homeSpec.groupingMode,
      viewGrouping.defaultItemStyle,
      viewGrouping.subGroupBy,
      map.entityTypes?.map(({ type, defaultGroupBy, collapsedAttributes }) => {
        const column = homeSpec.columns?.[type]
        return [
          type,
          column?.view,
          column?.groupBy === undefined ? defaultGroupBy : column.groupBy,
          collapsedAttributes,
        ]
      }),
      [...hiddenTypes],
    ])
  const lastHomeFrameRef = useRef<string | null>(null)
  useLayoutEffect(() => {
    // An arrange preview frames itself.
    if (viewMode || stageKey || unfoldKey || arrangeLayout) return
    if (lastHomeFrameRef.current === homeFrameKey) return
    const isFirst = lastHomeFrameRef.current === null
    lastHomeFrameRef.current = homeFrameKey
    // A map the user arranged is only framed when it replaces another layout.
    if (isFirst && homeFrameKey === 'freeform') return
    if (homeFrameKey && !store.getState().graph.editing) {
      scheduleFraming('layout')
    }
  }, [
    homeFrameKey,
    viewMode,
    stageKey,
    unfoldKey,
    arrangeLayout,
    scheduleFraming,
    store,
  ])

  const shownCount = visibleMapNodes.length
  const totalCount = scopedDoc.nodes.length
  const stageCount = useMemo(
    () =>
      layout && shownCount < totalCount
        ? { shown: shownCount, total: totalCount }
        : null,
    [layout, shownCount, totalCount],
  )
  useLayoutEffect(() => {
    useExploreStore.getState().setStageCount(stageCount)
  }, [stageCount])

  // Magnetic Summon & Handshake (`positionOverrides` + `summonFootprints`).
  const { positionOverrides, summonFootprints } = useMemo(() => {
    if (!summon) {
      return {
        positionOverrides: null as ReadonlyMap<string, Point> | null,
        summonFootprints: undefined as SummonFootprint[] | undefined,
      }
    }
    const shownById = new Map(visibleRealNodes.map((node) => [node.id, node]))
    const sourceNode = shownById.get(summon.sourceId)
    if (!sourceNode) {
      return {
        positionOverrides: null,
        summonFootprints: undefined,
      }
    }

    const sourceRect = getNodeRect(sourceNode, heightOf, plannedWidthOf)
    const candidates = getSummonCandidates(map, summon)
      .slice(0, 3)
      .flatMap(({ id }) => shownById.get(id) ?? [])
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
  }, [summon, map, visibleRealNodes, heightOf, plannedWidthOf])

  /** Null unless the drag only shows where nodes would go. */
  const dragRef = useRef<ItemDrag | null>(null)
  const [dragOverrides, setDragOverrides] = useState<ReadonlyMap<
    string,
    Point
  > | null>(null)

  // Everything that reads positions gets them from here.
  const placedNodes = useMemo(
    () => placeNodes(visibleRealNodes, positionOverrides, dragOverrides),
    [visibleRealNodes, positionOverrides, dragOverrides],
  )
  const placedById = useMemo(
    () => new Map(placedNodes.map((node) => [node.id, node])),
    [placedNodes],
  )
  useLayoutEffect(() => {
    placementRef.current = {
      nodes: placedNodes,
      byId: placedById,
      frameBounds: layout?.frameBounds ?? null,
      widthOf,
    }
    onPlacementChange?.()
  }, [placementRef, placedNodes, placedById, layout, widthOf, onPlacementChange])

  // Topology lens matches & hygiene report for badges/notches/bearing ticks.
  const lensMatches = useMemo(
    () => (activeLens ? getTopologyLensMatches(map, activeLens) : null),
    [map, activeLens],
  )

  const hygieneIds = useMemo(() => {
    if (!hygieneReport) return null
    const report = hygieneReport
    const ids = new Set<string>()
    for (const item of report.invalidProperties) ids.add(item.nodeId)
    for (const item of report.missingProperties) ids.add(item.nodeId)
    for (const item of report.brokenLinks) ids.add(item.nodeId)
    return ids.size > 0 ? ids : null
  }, [hygieneReport])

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
    const anchorNode = placedById.get(anchorId)
    if (!anchorNode) return []

    const anchorRect = getNodeRect(anchorNode, heightOf, plannedWidthOf)
    const leftProxies: MindMapNode[] = []
    const rightProxies: MindMapNode[] = []

    for (const realId of pulledProxyIds) {
      if (realId === anchorId) continue
      const shownNode = placedById.get(realId)
      const realNode = shownNode ?? map.nodes.find((n) => n.id === realId)
      if (!realNode) continue
      const realRect = getNodeRect(realNode, heightOf, plannedWidthOf)
      if (
        shownNode &&
        proxyViewportWorld &&
        intersects(realRect, proxyViewportWorld)
      ) {
        continue
      }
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
    placedById,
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

  // Dims what in-place tools or Group Solo leave out. Layouts leave their others out entirely.
  const dimmedIds = useMemo<ReadonlySet<string> | undefined>(() => {
    const soloGroup = soloGroupId
      ? layout?.groups?.find((g) => g.id === soloGroupId)
      : undefined
    const soloSet = soloGroup ? new Set(soloGroup.nodeIds) : null

    const keepSet: ReadonlySet<string> | null = hoveredProvenance?.pathNodeIds
      .size
      ? hoveredProvenance.pathNodeIds
      : (ribbon?.nodeIds ??
        (activeInspection === null && lensMatches
          ? lensMatches.nodeIds
          : soloSet))

    const explicitDimmed = layout?.sheetFilteredOutIds

    if (!keepSet && !explicitDimmed) return undefined

    const dimmed = new Set<string>()
    for (const node of visibleRealNodes) {
      if (satelliteIds.has(node.id)) continue
      if (keepSet && !keepSet.has(node.id) && !workingSetIds.has(node.id)) {
        dimmed.add(node.id)
      } else if (explicitDimmed?.has(node.id)) {
        dimmed.add(node.id)
      }
    }
    return dimmed.size > 0 ? dimmed : undefined
  }, [
    soloGroupId,
    hoveredProvenance,
    ribbon,
    activeInspection,
    layout,
    lensMatches,
    visibleRealNodes,
    workingSetIds,
    satelliteIds,
  ])

  // Forced highlighted edges (provenance beams + active ribbon edges).
  const forcedHighlightedEdgeIds = useMemo<ReadonlySet<string> | null>(() => {
    const hasProv = Boolean(hoveredProvenance?.pathEdgeIds.size)
    const hasRibbon = Boolean(ribbon?.edgeIds.size)
    if (!hasProv && !hasRibbon) return null
    const merged = new Set<string>()
    if (hoveredProvenance) {
      for (const id of hoveredProvenance.pathEdgeIds) merged.add(id)
    }
    if (ribbon) {
      for (const id of ribbon.edgeIds) merged.add(id)
    }
    return merged
  }, [hoveredProvenance, ribbon])

  // Node micro-badges & missing-property danger notches.
  const { nodeBadges, missingNotchIds } = useMemo(() => {
    const badges = new Map<string, string>()
    if (lensMatches) {
      for (const [id, text] of lensMatches.badges) badges.set(id, text)
    }
    if (layout?.corralGeometry) {
      for (const [id, text] of layout.corralGeometry.badges) {
        badges.set(id, text)
      }
    }
    const notches =
      layout?.corralGeometry && layout.corralGeometry.missingNotchIds.size > 0
        ? layout.corralGeometry.missingNotchIds
        : null
    return {
      nodeBadges: badges.size > 0 ? badges : null,
      missingNotchIds: notches,
    }
  }, [lensMatches, layout])

  // Row anchor resolver for hit-testing (`findEdgeAt`).
  const rowAnchorYForHitTest = useCallback<RowAnchorY>(
    (nodeId, edgeId) => {
      const offsetY = rowAnchorsRef.current.get(nodeId)?.get(edgeId)
      const node = placedById.get(nodeId)
      return node && offsetY !== undefined ? node.y + offsetY : undefined
    },
    [placedById],
  )

  // Axis lane lookup helper (shared by drag preview, drag-to-mutate, double-click, and ghost slot drop).
  const getAxisLaneAt = useCallback(
    (point: Point): AxisLaneDropTarget | null => {
      const geom = layout?.axisGeometry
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
    [layout],
  )

  // Walk-in-place when clicking a floating connected satellite node.
  const onWalkSatellite = useEventCallback((nodeId: string): boolean => {
    const meta = satelliteMetaById.get(nodeId)
    if (!meta || meta.role === 'walked') return false
    const satNode = placedById.get(nodeId)
    if (!satNode) return false
    const originNodeId =
      useExploreStore.getState().walkAnchor?.originNodeId ??
      selectedIds[0] ??
      nodeId
    useExploreStore.getState().setWalkAnchor({
      nodeId,
      position: { x: satNode.x, y: satNode.y },
      originNodeId,
    })
    run(ops.selectNodes([nodeId]))
    return true
  })

  const onReturnFromWalk = useEventCallback(() => {
    const origin = useExploreStore.getState().walkAnchor?.originNodeId
    useExploreStore.getState().setWalkAnchor(null)
    if (origin) {
      run(ops.selectNodes([origin]))
      onRevealNode(origin)
    } else {
      run(ops.select(null))
    }
  })

  const onOpenSatelliteInGraph = useEventCallback((nodeId: string) => {
    useExploreStore.getState().setWalkAnchor(null)
    useExploreStore.getState().selectView(GRAPH_VIEW_ID)
    run(ops.selectNodes([nodeId]))
    onRevealNode(nodeId)
  })

  // World-space Group Container Dragging (Rule 1: All Groups are draggable themselves).
  const getWorldDragHandleAt = useEventCallback(
    (worldPoint: Point, _screenPoint: Point): string | null => {
      const hit = hitRegistryRef.current.findWorldAt(worldPoint)
      if (!hit) return null
      if (hit.kind === 'group-drag') return hit.groupId
      if (hit.kind === 'edit-entity-type' && layout?.groups) {
        const match = layout.groups.find(
          (g) => g.draggable && contains(g.headerRect, worldPoint),
        )
        return match?.id ?? null
      }
      return null
    },
  )

  const onWorldDragStart = useEventCallback((groupId: string) => {
    const group = layout?.groups?.find((g) => g.id === groupId)
    if (!group) return
    playSound('lift')
    const baseOffset =
      getActiveView(useExploreStore.getState()).grouping.groupOffsets?.[
        groupId
      ] ?? { x: 0, y: 0 }
    const nodeStarts = new Map<string, Point>()
    for (const nid of group.nodeIds) {
      const placed = placedById.get(nid)
      if (placed) nodeStarts.set(nid, { x: placed.x, y: placed.y })
    }
    groupDragRef.current = {
      groupId,
      baseOffset,
      delta: { x: 0, y: 0 },
      nodeStarts,
    }
    canvasRef.current?.requestDraw()
  })

  const onWorldDragMove = useEventCallback((groupId: string, delta: Point) => {
    const active = groupDragRef.current
    if (!active || active.groupId !== groupId) return
    active.delta = delta
    const nextOverrides = new Map<string, Point>()
    for (const [nid, start] of active.nodeStarts) {
      nextOverrides.set(nid, { x: start.x + delta.x, y: start.y + delta.y })
    }
    setDragOverrides(nextOverrides)
    canvasRef.current?.requestDraw()
  })

  const onWorldDragEnd = useEventCallback((groupId: string, delta: Point) => {
    const active = groupDragRef.current
    groupDragRef.current = null
    setDragOverrides(null)
    if (!active || active.groupId !== groupId) return
    playSound('drop')
    useExploreStore.getState().setGroupOffset(groupId, {
      x: active.baseOffset.x + delta.x,
      y: active.baseOffset.y + delta.y,
    })
    canvasRef.current?.requestDraw()
  })

  const onWorldDragCancel = useEventCallback((_groupId: string) => {
    groupDragRef.current = null
    setDragOverrides(null)
    canvasRef.current?.requestDraw()
  })

  // Drag lifecycle: Rule 2 (locked by default in List/Grid/Table, Free opt-in, cross-group semantic drop).
  const onItemDragStart = useEventCallback((id: string) => {
    if (isProxyNodeId(id) || satelliteIds.has(id)) return
    const ownerGroup = layout?.groups
      ? findOwnerGroup(layout.groups, id)
      : null
    const isUngroupedFreeform = isFreeform && !ownerGroup && !unfoldedRect

    if (isUngroupedFreeform) {
      playSound('lift')
      draggingNodeIdRef.current = id
      if (freePositions) {
        run(ops.shiftLayout({ kind: 'positions', positions: freePositions }))
      }
      setIsFreeDragging(true)
      canvasRef.current?.requestDraw()
      return
    }

    const canFreeDragInGroup =
      (isFreeform && !ownerGroup) || ownerGroup?.itemStyle === 'free'
    const canDropToOtherGroup =
      hasAnyWritableDropTarget(layout?.groups) ||
      layoutMode?.kind === 'gravity' ||
      layoutMode?.kind === 'corral' ||
      layoutMode?.kind === 'axis' ||
      layoutMode?.kind === 'pivot' ||
      (layoutMode?.kind === 'sheet' && Boolean(layoutMode.groupBy))

    const locked = !canFreeDragInGroup && !canDropToOtherGroup
    draggingNodeIdRef.current = id
    if (!locked) playSound('lift')

    const ids = selectedIds.includes(id) ? selectedIds : [id]
    const nodes = ids.flatMap((dragged) => placedById.get(dragged) ?? [])
    dragRef.current = {
      id,
      starts: new Map(nodes.map(({ id: key, x, y }) => [key, { x, y }])),
      positions: null,
      ownerGroupId: ownerGroup?.id ?? null,
      locked,
    }
    canvasRef.current?.requestDraw()
  })

  /** Returns whether it handled the move, rather than leaving it to the map. */
  const onItemMove = useEventCallback(
    (id: string, x: number, y: number): boolean => {
      if (satelliteIds.has(id)) return true
      const drag = dragRef.current
      const start = drag?.starts.get(id)
      if (!drag || !start) return !isFreeform
      if (drag.locked) return true
      const snap =
        isFreeform && useSettings.getState().snapToGrid
          ? snapToGrid
          : (value: number) => value
      const dx = snap(x) - start.x
      const dy = snap(y) - start.y
      drag.positions = new Map(
        [...drag.starts].map(([key, from]) => [
          key,
          { x: from.x + dx, y: from.y + dy },
        ]),
      )
      setDragOverrides(drag.positions)
      return true
    },
  )

  const endDrag = () => {
    draggingNodeIdRef.current = null
    axisDragPreviewRef.current = null
    groupDropPreviewRef.current = null
    dragRef.current = null
    setDragOverrides(null)
    setIsFreeDragging(false)
  }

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
      if (dragId && world && !dragRef.current?.locked) {
        const doc = store.getState().graph.document
        const draggedNode = doc.nodes.find((n) => n.id === dragId)

        if (layout?.groups?.length && draggedNode) {
          const targetGroup = findDropTargetGroupAt(
            layout.groups,
            world,
            [draggedNode],
          )
          const sameGroup =
            targetGroup !== null &&
            targetGroup.nodeIds.includes(dragId) &&
            !targetGroup.subGroups?.length
          let deltaValue: number | undefined
          let sampleRaw: string | undefined
          if (targetGroup && !sameGroup && isEntityNode(draggedNode)) {
            const stats = getTypePropertyStats(doc, draggedNode.type)
            const excluded = new Set(
              targetGroup.dropTarget?.changes.map((c) => c.key) ?? [],
            )
            const aggStat =
              stats.find((s) => s.isCurrency && !excluded.has(s.key)) ??
              stats.find(
                (s) =>
                  s.isNumeric &&
                  s.coverage >= 0.5 &&
                  !excluded.has(s.key) &&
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

          groupDropPreviewRef.current =
            targetGroup && !sameGroup && targetGroup.dropTarget
              ? {
                  nodeId: dragId,
                  targetGroupId: targetGroup.id,
                  previewLabel: targetGroup.dropTarget.previewLabel,
                  deltaValue,
                  sampleRaw,
                }
              : null
          if (layout.axisGeometry) {
            axisDragPreviewRef.current = {
              nodeId: dragId,
              targetLaneKey:
                targetGroup && !sameGroup ? targetGroup.label : null,
              deltaValue,
              sampleRaw,
            }
          }
          needsDraw = true
        } else if (layout?.axisGeometry) {
          const geom = layout.axisGeometry
          const targetLane =
            geom.lanes.find((l) => contains(l.rect, world)) ??
            geom.lanes.find(
              (l) =>
                world.x >= l.rect.x &&
                world.x <= l.rect.x + l.rect.width &&
                world.y >= l.rect.y - 32 &&
                world.y <= l.rect.y + l.rect.height + 80,
            )
          axisDragPreviewRef.current = {
            nodeId: dragId,
            targetLaneKey: targetLane?.key ?? null,
          }
          needsDraw = true
        }
      }

      if (
        layout?.groups?.length ||
        effectiveSheetHeaders?.length ||
        layout?.pivotGeometry ||
        layout?.ribbonGeometry ||
        layout?.corralGeometry ||
        selectedIds.length === 1 ||
        unfoldedNodeId !== null ||
        workingSetIds.size > 0 ||
        hygieneIds !== null ||
        layout?.gravityMatchIds !== undefined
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
      const finishedDrag = dragRef.current
      const dropped = finishedDrag?.positions
      endDrag()
      if (isProxyNodeId(id) || satelliteIds.has(id)) return
      if (finishedDrag?.locked) {
        canvasRef.current?.requestDraw()
        return
      }
      playSound('drop')

      const ownerGroup = layout?.groups
        ? findOwnerGroup(layout.groups, id)
        : null

      if (isFreeform && !ownerGroup) {
        if (dropped) {
          const positions = new Map([...(freePositions ?? []), ...dropped])
          run(ops.shiftLayout({ kind: 'positions', positions }))
        }
        canvasRef.current?.requestDraw()
        return
      }

      const { selection: curSelection, document } = store.getState().graph
      const selIds = getSelectedNodeIds(curSelection)
      const draggedIds = new Set(selIds.includes(id) ? selIds : [id])
      const draggedNodes = document.nodes.filter(
        (node) =>
          draggedIds.has(node.id) &&
          (!visibleNodeIds || visibleNodeIds.has(node.id)),
      )
      /** Changes only the dragged nodes of the type this drop target is for. */
      const drop = (
        entityType: EntityNodeType | undefined,
        changes: readonly ops.PropertyChange[],
      ): boolean => {
        const ids = draggedNodes
          .filter((node) => !entityType || node.type === entityType)
          .map((node) => node.id)
        if (ids.length === 0 || changes.length === 0) return false
        run(ops.batchSetProperties(ids, changes))
        return true
      }

      // 1. Unified Group semantic drop target (works across Board, Timeline, 2D Grid, Table/Column sub-groups)
      if (layout?.groups?.length) {
        const targetGroup = findDropTargetGroupAt(
          layout.groups,
          worldPoint,
          draggedNodes,
        )
        const droppedInSameFreeGroup =
          ownerGroup?.itemStyle === 'free' &&
          targetGroup !== null &&
          targetGroup.id === ownerGroup.id
        if (targetGroup?.dropTarget && !droppedInSameFreeGroup) {
          const applied = drop(
            targetGroup.dropTarget.entityType,
            targetGroup.dropTarget.changes,
          )
          if (applied && ownerGroup?.itemStyle === 'free') {
            for (const nid of draggedIds) {
              useExploreStore.getState().setFreeNodeOffset(ownerGroup.id, nid, null)
            }
          }
          canvasRef.current?.requestDraw()
          return
        }
      }

      // 2. Opt-in `Free` Group item style: persist group-local offsets (non-destructive)
      if (ownerGroup?.itemStyle === 'free' && dropped && layout?.groupAutoPositions) {
        for (const [nid, dropPt] of dropped) {
          if (!ownerGroup.nodeIds.includes(nid)) continue
          const autoPt = layout.groupAutoPositions.get(nid)
          if (!autoPt) continue
          useExploreStore.getState().setFreeNodeOffset(ownerGroup.id, nid, {
            x: dropPt.x - autoPt.x,
            y: dropPt.y - autoPt.y,
          })
        }
        canvasRef.current?.requestDraw()
        return
      }

      // 3. Inspection drops (Corral / Gravity) & fallback axis/pivot drops
      if (layoutMode?.kind === 'axis' && layout?.axisGeometry) {
        const lane = getAxisLaneAt(worldPoint)
        if (lane) {
          drop(lane.entityType, [{ key: lane.propertyKey, value: lane.value }])
        }
      } else if (
        layoutMode?.kind === 'corral' &&
        layoutMode.tab === 'missing' &&
        layout?.corralGeometry
      ) {
        const targetZone = layout.corralGeometry.zones.find(
          (z) =>
            !z.isCorral &&
            z.propertyKey &&
            z.propertyValue !== undefined &&
            contains(z.rect, worldPoint),
        )
        if (
          targetZone?.entityType &&
          targetZone.propertyKey &&
          targetZone.propertyValue !== undefined
        ) {
          drop(targetZone.entityType, [
            { key: targetZone.propertyKey, value: targetZone.propertyValue },
          ])
        }
      } else if (layoutMode?.kind === 'gravity' && layout?.gravityGeometry) {
        const inside = contains(layout.gravityGeometry.frameRect, worldPoint)
        useExploreStore.getState().setActiveMode((prev) => {
          if (prev?.kind !== 'gravity') return prev
          const pinned = new Set(prev.pinnedIds)
          const excluded = new Set(prev.excludedIds)
          for (const { id: nid } of draggedNodes) {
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

  // An interrupted drag commits nothing more.
  const onItemDragCancel = useEventCallback((_id: string) => {
    endDrag()
    canvasRef.current?.requestDraw()
  })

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
        case 'group-drag':
          return true

        case 'group-menu': {
          const anchorScreen = canvasRef.current?.toScreen({
            x: worldHit.rect.x + worldHit.rect.width,
            y: worldHit.rect.y + worldHit.rect.height,
          })
          setGroupMenu({
            groupId: worldHit.groupId,
            anchorPoint: anchorScreen ?? screen,
          })
          return true
        }

        case 'group-style':
          explore.setGroupItemStyle(worldHit.groupId, worldHit.style)
          return true

        case 'group-tidy':
          explore.tidyGroup(worldHit.groupId)
          return true

        case 'group-sort': {
          const toggleDir = (key?: string | null, dir?: 'asc' | 'desc') =>
            key === worldHit.key && dir === 'asc' ? 'desc' : 'asc'
          const curView = getActiveView(explore)
          if (
            curView.spec.kind === 'graph' &&
            !curView.spec.groupingMode &&
            worldHit.entityType
          ) {
            const sort = curView.spec.columns?.[worldHit.entityType]?.sort
            const dir = toggleDir(sort?.key, sort?.dir)
            explore.updateActiveViewSpec((spec) =>
              updateGraphColumn(spec, worldHit.entityType!, {
                sort: { key: worldHit.key, dir },
              }),
            )
          } else {
            const curSort =
              curView.spec.kind === 'sheet' && curView.spec.config.sortKey
                ? {
                    key: curView.spec.config.sortKey,
                    dir: curView.spec.config.sortDir,
                  }
                : curView.grouping.sort
            explore.setViewSort({
              key: worldHit.key,
              dir: toggleDir(curSort?.key, curSort?.dir),
            })
          }
          return true
        }

        case 'edit-entity-type':
          setTypeEditor({ entityType: worldHit.entityType, anchorPoint: screen })
          return true

        case 'sheet-toggle': {
          if (
            layoutMode?.kind === 'sheet' &&
            layoutMode.entityType === worldHit.entityType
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
          const toggleDir = (key?: string | null, dir?: 'asc' | 'desc') =>
            key === worldHit.key && dir === 'asc' ? 'desc' : 'asc'
          // Changes the view's spec, as an inspection can be open above it.
          explore.updateActiveViewSpec((spec) => {
            if (spec.kind === 'graph') {
              const sort = spec.columns?.[worldHit.entityType]?.sort
              const dir = toggleDir(sort?.key, sort?.dir)
              return updateGraphColumn(spec, worldHit.entityType, {
                sort: { key: worldHit.key, dir },
              })
            }
            if (
              spec.kind !== 'sheet' ||
              spec.config.entityType !== worldHit.entityType
            ) {
              return spec
            }
            const { sortKey, sortDir } = spec.config
            return {
              ...spec,
              config: {
                ...spec.config,
                sortKey: worldHit.key,
                sortDir: toggleDir(sortKey, sortDir),
              },
            }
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
            updateSheet(({ alignNeighbors }) => ({
              alignNeighbors: !alignNeighbors,
            }))
            return true
          }
          if (worldHit.action === 'group') {
            const stats = getTypePropertyStats(
              scopedDoc,
              worldHit.entityType,
            ).filter(
              (s) =>
                !s.isCurrency &&
                s.distinctValues.length >= 2 &&
                s.distinctValues.length <= 12,
            )
            const keys = stats.map((s) => s.key)
            // Goes through each key, then back to ungrouped.
            updateSheet(({ groupBy }) => ({
              groupBy: keys[groupBy ? keys.indexOf(groupBy) + 1 : 0] ?? null,
            }))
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
          const cell = layout?.pivotGeometry?.cells.get(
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
          const neighbors = new Set<string>()
          for (const edge of scopedDoc.edges) {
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
      const sheetGroupBy =
        layoutMode?.kind === 'sheet' && layoutMode.groupBy
          ? new Map([[layoutMode.entityType, layoutMode.groupBy]])
          : undefined

      const activeGroupDrag: ActiveGroupDrag | null = groupDragRef.current
        ? {
            groupId: groupDragRef.current.groupId,
            delta: groupDragRef.current.delta,
          }
        : null

      return {
        document: placedDoc,
        heightOf,
        widthOf,
        hoveredWorldPoint: lastWorldPointRef.current,
        groups: layout?.groups,
        activeGroupDrag,
        groupDropPreview: groupDropPreviewRef.current,
        activeGroupSort: viewGrouping.sort ?? null,
        soloGroupId,
        cardGridMeta: layout?.cardGridMeta ?? null,
        timelineMeta: layout?.timelineMeta ?? null,
        editableHeaders: layoutMode === null,
        sheetHeaders: effectiveSheetHeaders,
        sheetSortBy: layout?.sheetSortBy,
        sheetGroupBy,
        sheetAlignNeighbors:
          layoutMode?.kind === 'sheet' ? layoutMode.alignNeighbors : false,
        sheetFilterActive:
          layoutMode?.kind === 'sheet' &&
          layoutMode.filterQuery.trim().length > 0,
        axisGeometry: layout?.axisGeometry,
        dragPreview: axisDragPreviewRef.current,
        gravityGeometry: layout?.gravityGeometry,
        compareGeometry: layout?.compareGeometry,
        pivotGeometry: layout?.pivotGeometry,
        ribbonGeometry: layout?.ribbonGeometry,
        originPositions:
          layoutMode?.kind === 'ribbon'
            ? new Map(baseDoc.nodes.map(({ id, x, y }) => [id, { x, y }]))
            : null,
        corralGeometry: layout?.corralGeometry,
        summonFootprints,
        ghostSlot: ghostSlotRef.current,
        provenanceBadges: hoveredProvenance?.badges ?? null,
        nodeBadges,
        missingNotchIds,
        workingSetIds: workingSetIds.size > 0 ? workingSetIds : null,
      }
    },
    [
      layoutMode,
      heightOf,
      widthOf,
      effectiveSheetHeaders,
      layout,
      viewGrouping.sort,
      soloGroupId,
      baseDoc,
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
        matchIds: layout?.gravityMatchIds ?? null,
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
      layout,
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

  const compareBottomPortNodeIds = useMemo(
    () =>
      layout?.compareGeometry ? new Set(layout.compareGeometry.compareIds) : null,
    [layout],
  )

  // Resolved edge curtain mode and live drag-tension active nodes.
  const resolvedCurtainMode = resolveCurtainMode(curtainMode, map.edges.length)
  const getDragActiveNodeIds = useCallback((): ReadonlySet<string> | null => {
    const dragId = draggingNodeIdRef.current
    return dragId ? new Set([dragId]) : null
  }, [])

  // Sheet rollup add/remove handlers for the controlled `RollupPopover`.
  const activeSheetRollups = useMemo(
    () => (viewMode?.kind === 'sheet' ? viewMode.rollups : []),
    [viewMode],
  )
  const handleAddRollup = useCallback(
    (spec: (typeof activeSheetRollups)[number]) =>
      updateSheet(({ rollups }) => ({ rollups: [...rollups, spec] })),
    [],
  )
  const handleRemoveRollup = useCallback(
    (id: string) =>
      updateSheet(({ rollups }) => ({
        rollups: rollups.filter((rollup) => rollup.id !== id),
      })),
    [],
  )

  return {
    canvasItems,
    scopedDoc,
    visibleRealNodes,
    visibleNodeIds,
    placedNodes,
    dimmedIds,
    positionOverrides,
    dragOverrides,
    layoutMode,
    isFreeform,
    stageCount,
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
    compareBottomPortNodeIds,
    timelineArcNodeIds: layout?.timelineArcNodeIds,
    sheetColumns: layout?.sheetColumns,
    getSheetColumnsForNode,
    satelliteMetaById,
    satelliteIds,
    onWalkSatellite,
    onReturnFromWalk,
    onOpenSatelliteInGraph,
    getWorldDragHandleAt,
    onWorldDragStart,
    onWorldDragMove,
    onWorldDragEnd,
    onWorldDragCancel,
    plannedWidthOf,
    compareKeys: layout?.compareGeometry?.compareKeys as
      | readonly CompareDiffKey[]
      | undefined,
    compareNodeIds:
      layoutMode?.kind === 'compare' ? layoutMode.nodeIds : undefined,
    pivotTileType:
      layoutMode?.kind === 'pivot' && layoutMode.mode === 'relation-matrix'
        ? layoutMode.colType
        : undefined,
    buildWorldChromeScene,
    buildScreenChromeScene,
    getAxisLaneAt,
    onItemDragStart,
    onItemMove,
    onItemDragEnd,
    onItemDragCancel,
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
    groupMenu,
    groupMenuGroup: groupMenu
      ? (layout?.groups?.find((g) => g.id === groupMenu.groupId) ?? null)
      : null,
    setGroupMenu,
  }
}
