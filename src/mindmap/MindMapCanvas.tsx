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
import { centerOn } from '../graph/geometry'
import { getNodeRect, type HeightOf } from '../graph/layout'
import type { EntityNode, MindMapNode, NodeType } from '../graph/model'
import { createNode, getNodeSpec } from '../graph/node-types'
import * as ops from '../graph/operations'
import { getFocusedNodeId, getSelectedNodeIds } from '../graph/state'
import { drawApertureFrame, drawEdges } from './edges/draw-edges'
import type { Hovered } from './edges/highlight'
import { EntityTypePopover } from './entity-types/EntityTypePopover'
import { MatrixConnectPopover, RollupPopover } from './explore'
import { useConnectionDrag } from './hooks/use-connection-drag'
import { useEdgeFlow } from './hooks/use-edge-flow'
import {
  isProxyNodeId,
  stripProxyNodeId,
  useExploreController,
} from './hooks/use-explore-controller'
import { useFocusLayout } from './hooks/use-focus-layout'
import type { FocusSnapshot } from './hooks/use-layout-shift'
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
import { useExploreStore } from './state/explore'
import { useSettings } from './state/settings'
import { useGraph, useMindMapStore } from './state/store'
import { CanvasActions } from './toolbar/CanvasActions'

type Props = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  focusSnapshotRef: RefObject<FocusSnapshot | null>
  /** The type of node to add. */
  activeType: NodeType
  onOpenHelp: () => void
  onOpenSettings: () => void
  onRevealNode: (nodeId: string) => void
  onCompare: (nodeIds: readonly string[]) => void
  onUnrollRibbon: () => void
  onCancelArrangePreview?: () => void
  onExpandHops: (
    seedIds: readonly string[],
    hops: 1 | 2 | 3,
    direction: 'in' | 'out' | 'both',
  ) => void
  onCameraChange?: (camera: Camera) => void
}

/** Nodes where they're drawn, so edges stay attached while they move. */
const placeNodes = (nodes: readonly MindMapNode[], getPosition: GetPosition) =>
  nodes.map((node) => {
    const position = getPosition(node)
    return position === node ? node : { ...node, ...position }
  })

/** Turns input into graph operations, and draws the result. */
export const MindMapCanvas = memo(function MindMapCanvas({
  canvasRef,
  heightOf,
  focusSnapshotRef,
  activeType,
  onOpenHelp,
  onOpenSettings,
  onRevealNode,
  onCompare,
  onUnrollRibbon,
  onCancelArrangePreview,
  onExpandHops,
  onCameraChange,
}: Props) {
  const store = useMindMapStore()
  const { run } = store.getState()
  const map = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)
  const grid = useSettings((settings) => settings.grid)
  const scroll = useSettings((settings) => settings.scroll)
  const snapToGrid = useSettings((settings) => settings.snapToGrid)
  const edgeType = useSettings((settings) => settings.edgeType)
  const isExploreLayoutActive = useExploreStore(
    (s) => s.activeMode !== null || s.unfoldedNodeId !== null,
  )
  const unfoldedNodeId = useExploreStore((s) => s.unfoldedNodeId)

  const [hovered, setHovered] = useState<Hovered>(null)
  const ghostSlotRef = useRef<GhostSlotPreview | null>(null)

  // A node grows while it's edited or unfolded, which can cover the ones below.
  const raisedIds = useMemo(() => {
    const set = new Set(getSelectedNodeIds(selection))
    if (unfoldedNodeId) set.add(unfoldedNodeId)
    return set
  }, [selection, unfoldedNodeId])

  const { visibleNodeIds: focusVisibleNodeIds } = useFocusLayout({
    canvasRef,
    heightOf,
    focusSnapshotRef,
    disabled: isExploreLayoutActive,
  })

  const explore = useExploreController({
    canvasRef,
    heightOf,
    focusSnapshotRef,
    focusVisibleNodeIds,
    ghostSlotRef,
    onRevealNode,
  })

  /** Pans to the selected node. Call it after an operation that selects one. */
  const revealSelection = useCallback(() => {
    const { document, selection: curSelection } = store.getState().graph
    // The focus layout frames the node itself.
    const focusOnSelect = useSettings.getState().focusBehavior === 'relayout'
    if (getFocusedNodeId(curSelection, focusOnSelect)) return
    const id = getSelectedNodeIds(curSelection).at(-1)
    const node = document.nodes.find((candidate) => candidate.id === id)
    if (node) {
      canvasRef.current?.reveal(getNodeRect(node, heightOf, explore.widthOf))
    }
  }, [store, canvasRef, heightOf, explore.widthOf])

  const addChild = useCallback(
    (nodeId: string) => {
      if (run(ops.addChild(nodeId))) revealSelection()
    },
    [run, revealSelection],
  )

  const { connectionRef, dropTargetId, startConnection, cancelConnection } =
    useConnectionDrag({
      canvasRef,
      heightOf,
      widthOf: explore.widthOf,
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

  const handleDoubleClickEmpty = useCallback(
    (point: Point): boolean => {
      const lane = explore.getAxisLaneAt(point)
      if (!lane) return false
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
    [explore, store, run],
  )

  const pointerEvents = useMindMapPointer({
    canvasRef,
    heightOf,
    widthOf: explore.widthOf,
    activeType,
    visibleNodeIds: explore.visibleNodeIds,
    hiddenEdgeLabels: explore.hiddenEdgeLabels,
    rowAnchorY: explore.rowAnchorYForHitTest,
    compareBottomPortNodeIds: explore.compareBottomPortNodeIds,
    timelineArcNodeIds: explore.timelineArcNodeIds,
    onHoverChange: setHovered,
    onDoubleClickEmpty: handleDoubleClickEmpty,
    onJumpToNode: handleJumpToNode,
  })

  const keyboardEvents = useMindMapKeyboard({
    visibleNodeIds: explore.visibleNodeIds,
    cancelConnection,
    revealSelection,
    onOpenHelp,
    onOpenSettings,
    onCompare,
    onUnrollRibbon,
    onCancelArrangePreview,
    onExpandHops,
  })

  // New edges take the setting from getDefaults. This updates existing ones.
  useEffect(() => {
    run(ops.setEdgeType(edgeType))
  }, [run, edgeType])

  const drawUnderlay = useCallback(
    (ctx: CanvasRenderingContext2D, getPosition: GetPosition) => {
      const placedNodes = placeNodes(explore.visibleRealNodes, getPosition)
      const placedDoc = { ...map, nodes: placedNodes }
      drawWorldUnderlay(
        ctx,
        explore.buildWorldChromeScene(placedDoc),
        getPosition,
        explore.hitRegistryRef.current,
      )

      const nodeById = new Map(placedNodes.map((node) => [node.id, node]))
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
      const placedNodes = placeNodes(explore.visibleRealNodes, getPosition)
      const placedDoc = { ...map, nodes: placedNodes }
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
      const placedNodes = placeNodes(explore.visibleRealNodes, getPosition)
      const placedDoc = { ...map, nodes: placedNodes }
      drawScreenChrome(
        ctx,
        camera,
        viewport,
        explore.buildScreenChromeScene(placedDoc),
        getPosition,
        explore.hitRegistryRef.current,
      )
    },
    [explore, map],
  )

  const renderNode = useCallback(
    ({ id, type, data, appearance }: MindMapNode) => {
      const isProxy = isProxyNodeId(id)
      const sheetCols =
        !isProxy && explore.sheetEntityType === type
          ? explore.sheetColumns
          : undefined
      const cmpKeys =
        !isProxy && explore.compareNodeIds?.includes(id)
          ? explore.compareKeys
          : undefined
      const customW = !isProxy
        ? explore.sheetWidthByNodeId.get(id)
        : undefined

      return (
        <NodeView
          id={id}
          type={type}
          data={data}
          appearance={appearance}
          isDropTarget={!isProxy && dropTargetId === id}
          isProxy={isProxy}
          onAddChild={addChild}
          onPortPointerDown={startConnection}
          onDismissProxy={handleDismissProxy}
          onJumpToNode={handleJumpToNode}
          onNeighborClick={handleJumpToNode}
          onRowAnchorsChange={explore.handleRowAnchorsChange}
          sheetColumns={sheetCols}
          compareKeys={cmpKeys}
          customWidth={customW}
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
      explore.sheetEntityType,
      explore.sheetColumns,
      explore.compareNodeIds,
      explore.compareKeys,
      explore.sheetWidthByNodeId,
    ],
  )

  const handleCameraChange = useCallback(
    (camera: Camera) => {
      explore.syncProxyViewport(camera)
      onCameraChange?.(camera)
    },
    [explore, onCameraChange],
  )

  return (
    <>
      <InfiniteCanvas
        ref={canvasRef}
        items={explore.canvasItems}
        renderItem={renderNode}
        raisedIds={raisedIds}
        dimmedIds={explore.dimmedIds}
        positionOverrides={explore.positionOverrides}
        itemGutter={NODE_GUTTER}
        isDragStepped={snapToGrid}
        grid={grid}
        scroll={scroll}
        {...pointerEvents}
        onItemDragStart={explore.onItemDragStart}
        onItemDragEnd={explore.onItemDragEnd}
        onScreenPointerMove={explore.onScreenPointerMove}
        onScreenClick={explore.onScreenClick}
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
    </>
  )
})
