import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import type { Camera } from '../canvas/camera'
import { InfiniteCanvas } from '../canvas/InfiniteCanvas'
import type { GetPosition } from '../canvas/motion'
import type { CanvasHandle } from '../canvas/types'
import type { Point, Size } from '../geometry'
import { boundsOf, centerOn } from '../graph/geometry'
import { getNodeRect, type HeightOf } from '../graph/layout'
import type { LayoutType } from '../graph/layouts'
import type {
  EntityNode,
  MindMapDocument,
  MindMapNode,
  NodeType,
} from '../graph/model'
import { createNode, getNodeSpec } from '../graph/node-types'
import * as ops from '../graph/operations'
import { getFocusedNodeId, getSelectedNodeIds } from '../graph/state'
import { CanvasContextMenu } from './controls/CanvasContextMenu'
import { EdgeLabelPopover } from './controls/EdgeLabelPopover'
import { NodeActionBar } from './controls/NodeActionBar'
import type { ContextMenuState } from './controls/types'
import { drawApertureFrame, drawEdges } from './edges/draw-edges'
import type { Hovered } from './edges/highlight'
import { findEdgeAt } from './edges/hit-test'
import { EntityTypePopover } from './entity-types/EntityTypePopover'
import { GroupMenu, MatrixConnectPopover, RollupPopover } from './explore'
import { useConnectionDrag } from './hooks/use-connection-drag'
import { useEdgeFlow } from './hooks/use-edge-flow'
import {
  isProxyNodeId,
  stripProxyNodeId,
  useExploreController,
  type AxisLaneDropTarget,
  type Placement,
} from './hooks/use-explore-controller'
import { useMindMapKeyboard } from './hooks/use-mind-map-keyboard'
import { useMindMapPointer } from './hooks/use-mind-map-pointer'
import { NODE_GUTTER } from './nodes/gutter'
import { NodeView } from './nodes/NodeView'
import { drawScreenChrome } from './overlays/draw-screen-chrome'
import {
  drawWorldOverlay,
  drawWorldUnderlay,
  type GhostSlotPreview,
} from './overlays/draw-world-chrome'
import { useExploreStore, type GroupSummary } from './state/explore'
import { ScopedDocumentContext } from './state/scope'
import { useSettings } from './state/settings'
import { useGraph, useMindMapStore } from './state/store'
import { CanvasActions } from './toolbar/CanvasActions'

type Props = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  /** Filled in with what's on the canvas, for the UI around it. */
  placementRef: RefObject<Placement | null>
  onPlacementChange: () => void
  /** The type of node to add. */
  activeType: NodeType
  onOpenHelp: () => void
  onOpenSettings: () => void
  onOpenTypes: () => void
  onRevealNode: (nodeId: string) => void
  onShowAll: () => void
  onTrace: (nodeId: string, direction: 'upstream' | 'downstream') => void
  onFindPaths: (fromId: string, toId: string) => void
  onCompare: (nodeIds: readonly string[]) => void
  onUnrollRibbon: () => void
  onPreviewArrange: (layout: LayoutType) => void
  onApplyArrangePreview: () => void
  onCancelArrangePreview?: () => void
  onExpandHops: (
    seedIds: readonly string[],
    hops: 1 | 2 | 3,
    direction: 'in' | 'out' | 'both',
  ) => void
  onCameraChange?: (camera: Camera) => void
  onFocusGroup?: (group: GroupSummary) => void
  onFitAllGroups?: () => void
}

/** Nodes where they're drawn, so edges stay attached while they move. */
const animateNodes = (nodes: readonly MindMapNode[], getPosition: GetPosition) =>
  nodes.map((node) => {
    const position = getPosition(node)
    return position === node ? node : { ...node, ...position }
  })

/** Turns input into graph operations, and draws the result. */
export const MindMapCanvas = memo(function MindMapCanvas({
  canvasRef,
  heightOf,
  placementRef,
  onPlacementChange,
  activeType,
  onOpenHelp,
  onOpenSettings,
  onOpenTypes,
  onRevealNode,
  onShowAll,
  onTrace,
  onFindPaths,
  onCompare,
  onUnrollRibbon,
  onPreviewArrange,
  onApplyArrangePreview,
  onCancelArrangePreview,
  onExpandHops,
  onCameraChange,
  onFocusGroup,
  onFitAllGroups,
}: Props) {
  const store = useMindMapStore()
  const { run } = store.getState()
  const map = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)
  const grid = useSettings((settings) => settings.grid)
  const scroll = useSettings((settings) => settings.scroll)
  const snapToGrid = useSettings((settings) => settings.snapToGrid)
  const edgeType = useSettings((settings) => settings.edgeType)
  const unfoldedNodeId = useExploreStore((s) => s.unfoldedNodeId)

  const [hovered, setHovered] = useState<Hovered>(null)
  const [hoveredRealNodeId, setHoveredRealNodeId] = useState<string | null>(
    null,
  )
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const [edgeLabelPopover, setEdgeLabelPopover] = useState<{
    edgeId: string
    anchorPoint: { x: number; y: number }
  } | null>(null)
  const ghostSlotRef = useRef<GhostSlotPreview | null>(null)
  /** Every pass of a frame draws the same nodes, so the first computes them. */
  const frameDocRef = useRef<MindMapDocument | null>(null)
  const actionBarSyncRef = useRef<(() => void) | null>(null)

  const registerActionBarSync = useCallback((fn: (() => void) | null) => {
    actionBarSyncRef.current = fn
  }, [])

  const explore = useExploreController({
    canvasRef,
    heightOf,
    placementRef,
    onPlacementChange,
    ghostSlotRef,
    onRevealNode,
  })

  // A node grows while it's edited or unfolded, and floating satellites sit above groups.
  const raisedIds = useMemo(() => {
    const set = new Set(getSelectedNodeIds(selection))
    if (unfoldedNodeId) set.add(unfoldedNodeId)
    for (const id of explore.satelliteIds) set.add(id)
    return set
  }, [selection, unfoldedNodeId, explore.satelliteIds])

  /** Pans to the selected node. Call it after an operation that selects one. */
  const revealSelection = useCallback(() => {
    // The new node isn't placed until the canvas has rendered it.
    requestAnimationFrame(() => {
      const { selection: curSelection } = store.getState().graph
      const { activeMode } = useExploreStore.getState()
      // The focus layout frames the node itself.
      const focusOnSelect = useSettings.getState().focusBehavior === 'relayout'
      if (!activeMode && getFocusedNodeId(curSelection, focusOnSelect)) return
      const id = getSelectedNodeIds(curSelection).at(-1)
      const placement = placementRef.current
      const node = id && placement?.byId.get(id)
      if (node) {
        canvasRef.current?.reveal(
          getNodeRect(node, heightOf, placement?.widthOf),
        )
      }
    })
  }, [store, canvasRef, placementRef, heightOf])

  const addChild = useCallback(
    (nodeId: string) => {
      if (run(ops.addChild(nodeId))) revealSelection()
    },
    [run, revealSelection],
  )

  const addSibling = useCallback(
    (nodeId: string) => {
      if (run(ops.addSibling(nodeId))) revealSelection()
    },
    [run, revealSelection],
  )

  const addParent = useCallback(
    (nodeId: string) => {
      if (run(ops.addParent(nodeId))) revealSelection()
    },
    [run, revealSelection],
  )

  const fitNodes = useCallback(
    (nodeIds: readonly string[]) => {
      if (nodeIds.length === 0) return
      const idSet = new Set(nodeIds)
      const rects = explore.placedNodes
        .filter((node) => idSet.has(node.id))
        .map((node) => getNodeRect(node, heightOf, explore.widthOf))
      if (rects.length > 0) {
        canvasRef.current?.fit(boundsOf(rects))
      }
    },
    [explore.placedNodes, heightOf, explore.widthOf, canvasRef],
  )

  const resetZoom = useCallback(() => {
    canvasRef.current?.resetZoom()
  }, [canvasRef])

  const {
    connectionRef,
    dropTargetId,
    isConnecting,
    startConnection,
    cancelConnection,
  } = useConnectionDrag({
      canvasRef,
      heightOf,
      placementRef,
      activeType,
      revealSelection,
      getAxisLaneAt: explore.getAxisLaneAt,
      ghostSlotRef,
    })

  const flowOffsetRef = useEdgeFlow(
    canvasRef,
    hovered,
    explore.forcedHighlightedEdgeIds,
  )

  const handleJumpToNode = useCallback(
    (nodeId: string) => {
      const realId = stripProxyNodeId(nodeId)
      run(ops.selectNodes([realId]))
      onRevealNode(realId)
    },
    [run, onRevealNode],
  )

  const handleDismissProxy = useCallback((nodeId: string) => {
    useExploreStore.getState().dismissProxy(stripProxyNodeId(nodeId))
  }, [])

  const addNodeInLane = useCallback(
    (point: Point, lane: AxisLaneDropTarget): boolean => {
      const doc = store.getState().graph.document
      const spec = getNodeSpec(lane.entityType, doc.entityTypes)
      const position = centerOn(spec.size, point)
      const base = createNode(
        crypto.randomUUID(),
        lane.entityType,
        position,
        null,
        doc.entityTypes,
      ) as EntityNode
      const node: EntityNode = {
        ...base,
        data: {
          label: '',
          properties:
            lane.value !== null
              ? [{ key: lane.propertyKey, value: lane.value }]
              : [],
        },
      }
      return run(ops.addNode(node))
    },
    [store, run],
  )

  const handleDoubleClickEmpty = useCallback(
    (point: Point): boolean => {
      const lane = explore.getAxisLaneAt(point)
      if (!lane) return false
      return addNodeInLane(point, lane)
    },
    [explore, addNodeInLane],
  )

  const handleAddNodeAt = useCallback(
    (point: Point, type: NodeType, lane?: AxisLaneDropTarget | null) => {
      if (lane && lane.entityType === type) {
        addNodeInLane(point, lane)
        return
      }
      run(ops.addNodeAt(point, type))
    },
    [addNodeInLane, run],
  )

  const closeContextMenu = useCallback(() => setContextMenu(null), [])

  const handleOpenMoreMenu = useCallback(
    (
      nodeId: string,
      anchorRect: { x: number; y: number; width: number; height: number },
    ) => {
      setContextMenu({
        target: { kind: 'node', nodeId },
        anchorRect,
        fromActionBarNodeId: nodeId,
      })
    },
    [],
  )

  const handleEditEdgeLabel = useCallback(
    (edgeId: string, anchorPoint: { x: number; y: number }) => {
      setEdgeLabelPopover({ edgeId, anchorPoint })
    },
    [],
  )

  const handleConnectPair = useCallback(
    (
      fromNodeId: string,
      toNodeId: string,
      anchorPoint: { x: number; y: number },
    ) => {
      explore.setMatrixConnect({ fromNodeId, toNodeId, anchorPoint })
    },
    [explore],
  )

  const handleContextMenu = useCallback(
    ({
      itemId,
      worldPoint,
      clientPoint,
      target,
    }: {
      itemId: string | null
      worldPoint: Point
      screenPoint: Point
      clientPoint: Point
      target: EventTarget | null
    }) => {
      if (connectionRef.current !== null) {
        cancelConnection()
        return
      }

      const anchorRect = {
        x: clientPoint.x,
        y: clientPoint.y,
        width: 0,
        height: 0,
      }

      if (useExploreStore.getState().arrangePreview !== null) {
        setContextMenu({ target: { kind: 'arrange-preview' }, anchorRect })
        return
      }

      const { graph } = store.getState()
      if (graph.editing !== null) {
        run(ops.stopEditing(graph.editing.id))
      }

      // Right-clicking a relation row inside an unfolded Patchbay Focus Card opens the Edge menu.
      if (target instanceof Element) {
        const patchbayEdgeId = target.closest<HTMLElement>(
          '[data-patchbay-edge-id]',
        )?.dataset.patchbayEdgeId
        if (patchbayEdgeId) {
          run(ops.select({ kind: 'edge', id: patchbayEdgeId }))
          setContextMenu({
            target: { kind: 'edge', edgeId: patchbayEdgeId },
            anchorRect,
          })
          return
        }
      }

      if (itemId) {
        if (isProxyNodeId(itemId)) {
          setContextMenu({
            target: { kind: 'proxy', realNodeId: stripProxyNodeId(itemId) },
            anchorRect,
          })
          return
        }

        const currentSelected = getSelectedNodeIds(
          store.getState().graph.selection,
        )
        if (currentSelected.length >= 2 && currentSelected.includes(itemId)) {
          setContextMenu({
            target: {
              kind: 'multi-node',
              nodeIds: currentSelected,
              clickedNodeId: itemId,
            },
            anchorRect,
          })
          return
        }

        if (currentSelected.length !== 1 || currentSelected[0] !== itemId) {
          // `boxed: true` prevents focus-relayout from jumping the graph under the menu.
          run(ops.select({ kind: 'nodes', ids: [itemId], boxed: true }))
        }
        setContextMenu({ target: { kind: 'node', nodeId: itemId }, anchorRect })
        return
      }

      // Check canvas-drawn relation matrix cells before falling back to edge/background.
      const chromeHit =
        explore.hitRegistryRef.current.findWorldAt(worldPoint)
      if (
        chromeHit?.kind === 'pivot-cell' &&
        !chromeHit.isEmpty &&
        chromeHit.rowNodeId &&
        chromeHit.colNodeId
      ) {
        const pairEdge = store
          .getState()
          .graph.document.edges.find(
            (candidate) =>
              (candidate.from.nodeId === chromeHit.rowNodeId &&
                candidate.to.nodeId === chromeHit.colNodeId) ||
              (candidate.from.nodeId === chromeHit.colNodeId &&
                candidate.to.nodeId === chromeHit.rowNodeId),
          )
        if (pairEdge) {
          run(ops.select({ kind: 'edge', id: pairEdge.id }))
          setContextMenu({
            target: { kind: 'edge', edgeId: pairEdge.id },
            anchorRect,
          })
          return
        }
      }

      const edge = findEdgeAt(
        {
          ...store.getState().graph.document,
          nodes: [...explore.placedNodes],
        },
        worldPoint,
        canvasRef.current?.getZoom() ?? 1,
        heightOf,
        {
          hiddenEdgeLabels: explore.hiddenEdgeLabels,
          widthOf: explore.widthOf,
          rowAnchorY: explore.rowAnchorYForHitTest,
          compareBottomPortNodeIds: explore.compareBottomPortNodeIds,
          timelineArcNodeIds: explore.timelineArcNodeIds,
        },
      )
      if (edge) {
        run(ops.select({ kind: 'edge', id: edge.id }))
        setContextMenu({ target: { kind: 'edge', edgeId: edge.id }, anchorRect })
        return
      }

      setContextMenu({
        target: {
          kind: 'canvas',
          worldPoint,
          axisLane: explore.getAxisLaneAt(worldPoint),
        },
        anchorRect,
      })
    },
    [
      connectionRef,
      cancelConnection,
      store,
      run,
      explore,
      canvasRef,
      heightOf,
    ],
  )

  const pointerEvents = useMindMapPointer({
    canvasRef,
    heightOf,
    widthOf: explore.widthOf,
    activeType,
    visibleNodeIds: explore.visibleNodeIds,
    placedNodes: explore.placedNodes,
    onItemMove: explore.onItemMove,
    hiddenEdgeLabels: explore.hiddenEdgeLabels,
    rowAnchorY: explore.rowAnchorYForHitTest,
    compareBottomPortNodeIds: explore.compareBottomPortNodeIds,
    timelineArcNodeIds: explore.timelineArcNodeIds,
    onHoverChange: setHovered,
    onDoubleClickEmpty: handleDoubleClickEmpty,
    onJumpToNode: handleJumpToNode,
    onWalkSatellite: explore.onWalkSatellite,
  })

  const handleCanvasHover = useCallback(
    (itemId: string | null, point: Point | null) => {
      pointerEvents.onHover(itemId, point)
      const realId = itemId && !isProxyNodeId(itemId) ? itemId : null
      setHoveredRealNodeId((prev) => (prev === realId ? prev : realId))
    },
    [pointerEvents],
  )

  const keyboardEvents = useMindMapKeyboard({
    visibleNodeIds: explore.visibleNodeIds,
    shown: { nodes: explore.placedNodes, widthOf: explore.widthOf },
    cancelConnection,
    revealSelection,
    onOpenHelp,
    onOpenSettings,
    onCompare,
    onUnrollRibbon,
    onCancelArrangePreview,
    onExpandHops,
    onFocusGroup,
    onFitAllGroups,
  })

  // New edges take the setting from getDefaults. This updates existing ones.
  useEffect(() => {
    run(ops.setEdgeType(edgeType))
  }, [run, edgeType])

  const drawUnderlay = useCallback(
    (ctx: CanvasRenderingContext2D, getPosition: GetPosition) => {
      const placedDoc = {
        ...map,
        nodes: animateNodes(explore.visibleRealNodes, getPosition),
      }
      frameDocRef.current = placedDoc
      drawWorldUnderlay(
        ctx,
        explore.buildWorldChromeScene(placedDoc),
        getPosition,
        explore.hitRegistryRef.current,
      )

      const nodeById = new Map(placedDoc.nodes.map((node) => [node.id, node]))
      const rowAnchorY = explore.createLiveRowAnchorY(nodeById, getPosition)

      drawEdges(ctx, {
        map: placedDoc,
        selection,
        hovered,
        connection: connectionRef.current,
        newEdgeType: edgeType,
        flowOffset: flowOffsetRef.current,
        heightOf,
        curtainMode: explore.resolvedCurtainMode,
        edgeLabelMode: explore.edgeLabelMode,
        semanticEdgeStyles: explore.semanticEdgeStyles,
        zoom: canvasRef.current?.getZoom() ?? 1,
        aperture: explore.apertureRef.current,
        hiddenEdgeLabels: explore.hiddenEdgeLabels,
        forcedHighlightedEdgeIds: explore.forcedHighlightedEdgeIds,
        activeNodeIds: explore.getDragActiveNodeIds(),
        dimmedNodeIds: explore.dimmedIds,
        widthOf: explore.widthOf,
        rowAnchorY,
        compareBottomPortNodeIds: explore.compareBottomPortNodeIds,
        timelineArcNodeIds: explore.timelineArcNodeIds,
        reducedMotion: explore.reducedMotionRef.current,
      })
    },
    [
      explore,
      map,
      selection,
      hovered,
      connectionRef,
      edgeType,
      flowOffsetRef,
      heightOf,
      canvasRef,
    ],
  )

  const drawOverlay = useCallback(
    (ctx: CanvasRenderingContext2D, getPosition: GetPosition) => {
      const placedDoc = frameDocRef.current ?? map
      drawWorldOverlay(ctx, explore.buildWorldChromeScene(placedDoc), getPosition)

      const aperture = explore.apertureRef.current
      if (aperture) {
        drawApertureFrame(ctx, aperture, canvasRef.current?.getZoom() ?? 1)
      }
    },
    [explore, map, canvasRef],
  )

  const drawScreenOverlay = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      camera: Camera,
      viewport: Size,
      getPosition: GetPosition,
    ) => {
      const placedDoc = frameDocRef.current ?? map
      drawScreenChrome(
        ctx,
        camera,
        viewport,
        explore.buildScreenChromeScene(placedDoc),
        getPosition,
        explore.hitRegistryRef.current,
      )
      actionBarSyncRef.current?.()
    },
    [explore, map],
  )

  const {
    plannedWidthOf,
    getSheetColumnsForNode,
    satelliteMetaById,
    onOpenSatelliteInGraph,
    onReturnFromWalk,
  } = explore
  const renderNode = useCallback(
    ({ id, type, data, appearance }: MindMapNode) => {
      const isProxy = isProxyNodeId(id)
      const satMeta = !isProxy ? satelliteMetaById.get(id) : undefined
      // Unfolded nodes and floating satellites are cards, even in a table.
      const sheetCols =
        isProxy || id === unfoldedNodeId
          ? undefined
          : getSheetColumnsForNode(id, type)
      const cmpKeys =
        !isProxy && explore.compareNodeIds?.includes(id)
          ? explore.compareKeys
          : undefined
      const customW =
        isProxy ||
        id === unfoldedNodeId ||
        cmpKeys !== undefined ||
        explore.pivotTileType === type
          ? undefined
          : plannedWidthOf(id)

      return (
        <NodeView
          id={id}
          type={type}
          data={data}
          appearance={appearance}
          isDropTarget={!isProxy && dropTargetId === id}
          isProxy={isProxy}
          satelliteRole={satMeta?.role}
          satelliteVerb={satMeta?.verb}
          onOpenInGraph={satMeta ? onOpenSatelliteInGraph : undefined}
          onReturnFromWalk={
            satMeta?.role === 'walked' ? onReturnFromWalk : undefined
          }
          onAddChild={addChild}
          onPortPointerDown={startConnection}
          onDismissProxy={handleDismissProxy}
          onJumpToNode={handleJumpToNode}
          onNeighborClick={handleJumpToNode}
          onRowAnchorsChange={explore.handleRowAnchorsChange}
          sheetColumns={sheetCols}
          compareKeys={cmpKeys}
          customWidth={customW}
          isPivotHeaderTile={!isProxy && explore.pivotTileType === type}
        />
      )
    },
    [
      dropTargetId,
      addChild,
      startConnection,
      handleDismissProxy,
      handleJumpToNode,
      explore.handleRowAnchorsChange,
      getSheetColumnsForNode,
      satelliteMetaById,
      onOpenSatelliteInGraph,
      onReturnFromWalk,
      explore.compareNodeIds,
      explore.compareKeys,
      plannedWidthOf,
      explore.pivotTileType,
      unfoldedNodeId,
    ],
  )

  const handleCameraChange = useCallback(
    (camera: Camera) => {
      explore.syncProxyViewport(camera)
      actionBarSyncRef.current?.()
      onCameraChange?.(camera)
    },
    [explore, onCameraChange],
  )

  return (
    <>
      <ScopedDocumentContext value={explore.scopedDoc}>
        <InfiniteCanvas
          ref={canvasRef}
          items={explore.canvasItems}
          renderItem={renderNode}
          raisedIds={raisedIds}
          dimmedIds={explore.dimmedIds}
          positionOverrides={explore.positionOverrides}
          dragOverrides={explore.dragOverrides}
          itemGutter={NODE_GUTTER}
          isDragStepped={snapToGrid && explore.isFreeform}
          grid={grid}
          scroll={scroll}
          {...pointerEvents}
          onHover={handleCanvasHover}
          onItemDragStart={explore.onItemDragStart}
          onItemDragEnd={explore.onItemDragEnd}
          onItemDragCancel={explore.onItemDragCancel}
          getWorldDragHandleAt={explore.getWorldDragHandleAt}
          onWorldDragStart={explore.onWorldDragStart}
          onWorldDragMove={explore.onWorldDragMove}
          onWorldDragEnd={explore.onWorldDragEnd}
          onWorldDragCancel={explore.onWorldDragCancel}
          onScreenPointerMove={explore.onScreenPointerMove}
          onScreenClick={explore.onScreenClick}
          onContextMenu={handleContextMenu}
          {...keyboardEvents}
          onCameraChange={handleCameraChange}
          drawUnderlay={drawUnderlay}
          drawOverlay={drawOverlay}
          drawScreenOverlay={drawScreenOverlay}
          toolbar={
            <CanvasActions
              onOpenHelp={onOpenHelp}
              onOpenSettings={onOpenSettings}
            />
          }
        />
      </ScopedDocumentContext>

      <GroupMenu
        anchor={explore.groupMenu}
        group={explore.groupMenuGroup}
        onClose={() => explore.setGroupMenu(null)}
        onEditEntityType={(entityType, anchorPoint) =>
          explore.setTypeEditor({ entityType, anchorPoint })
        }
      />

      {explore.typeEditor && explore.editingType && (
        <EntityTypePopover
          open
          entity={explore.editingType}
          anchorPoint={explore.typeEditor.anchorPoint}
          onOpenChange={(open) => {
            if (!open) explore.setTypeEditor(null)
          }}
        />
      )}

      {explore.rollupPopover && (
        <RollupPopover
          open
          onOpenChange={(open) => {
            if (!open) explore.setRollupPopover(null)
          }}
          entityType={explore.rollupPopover.entityType}
          rollups={explore.activeSheetRollups}
          onAddRollup={explore.handleAddRollup}
          onRemoveRollup={explore.handleRemoveRollup}
          anchorPoint={explore.rollupPopover.anchorPoint}
        />
      )}

      <MatrixConnectPopover
        open={explore.matrixConnect !== null}
        onOpenChange={(open) => {
          if (!open) explore.setMatrixConnect(null)
        }}
        fromNodeId={explore.matrixConnect?.fromNodeId ?? null}
        toNodeId={explore.matrixConnect?.toNodeId ?? null}
        anchorPoint={explore.matrixConnect?.anchorPoint ?? null}
      />

      <EdgeLabelPopover
        open={edgeLabelPopover !== null}
        onOpenChange={(open) => {
          if (!open) setEdgeLabelPopover(null)
        }}
        edgeId={edgeLabelPopover?.edgeId ?? null}
        anchorPoint={edgeLabelPopover?.anchorPoint ?? null}
      />

      <NodeActionBar
        canvasRef={canvasRef}
        layoutMode={explore.layoutMode}
        hoveredNodeId={hoveredRealNodeId}
        isConnecting={isConnecting}
        isExternalMenuOpen={
          contextMenu !== null && !contextMenu.fromActionBarNodeId
        }
        moreMenuNodeId={contextMenu?.fromActionBarNodeId ?? null}
        onAddChild={addChild}
        onOpenMoreMenu={handleOpenMoreMenu}
        onRegisterSync={registerActionBarSync}
      />

      <CanvasContextMenu
        state={contextMenu}
        onClose={closeContextMenu}
        activeType={activeType}
        visibleNodeIds={explore.visibleNodeIds}
        isFreeform={explore.isFreeform}
        onAddNodeAt={handleAddNodeAt}
        onAddChild={addChild}
        onAddSibling={addSibling}
        onAddParent={addParent}
        onRevealNode={onRevealNode}
        onFitNodes={fitNodes}
        onShowAll={onShowAll}
        onResetZoom={resetZoom}
        onTrace={onTrace}
        onFindPaths={onFindPaths}
        onUnrollRibbon={onUnrollRibbon}
        onCompare={onCompare}
        onExpandHops={onExpandHops}
        onConnectPair={handleConnectPair}
        onEditEdgeLabel={handleEditEdgeLabel}
        onJumpToNode={handleJumpToNode}
        onDismissProxy={handleDismissProxy}
        onPreviewArrange={onPreviewArrange}
        onApplyArrangePreview={onApplyArrangePreview}
        onCancelArrangePreview={onCancelArrangePreview ?? (() => {})}
        onOpenTypes={onOpenTypes}
        onOpenHelp={onOpenHelp}
        onOpenSettings={onOpenSettings}
      />
    </>
  )
})
