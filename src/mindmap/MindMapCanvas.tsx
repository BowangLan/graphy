import { memo, useCallback, useEffect, useMemo, useState, type RefObject } from 'react'
import { InfiniteCanvas } from '../canvas/InfiniteCanvas'
import type { GetPosition } from '../canvas/motion'
import type { CanvasHandle } from '../canvas/types'
import { getNodeRect, type HeightOf } from '../graph/layout'
import type { MindMapNode, NodeType } from '../graph/model'
import * as ops from '../graph/operations'
import { getSelectedNodeIds } from '../graph/state'
import { drawEdges } from './edges/draw-edges'
import type { Hovered } from './edges/highlight'
import { useConnectionDrag } from './hooks/use-connection-drag'
import { useEdgeFlow } from './hooks/use-edge-flow'
import { useFocusLayout } from './hooks/use-focus-layout'
import type { FocusSnapshot } from './hooks/use-layout-shift'
import { useMindMapKeyboard } from './hooks/use-mind-map-keyboard'
import { useMindMapPointer } from './hooks/use-mind-map-pointer'
import { NODE_GUTTER } from './nodes/gutter'
import { NodeView } from './nodes/NodeView'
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
}: Props) {
  const store = useMindMapStore()
  const { run } = store.getState()
  const map = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)
  const grid = useSettings((settings) => settings.grid)
  const scroll = useSettings((settings) => settings.scroll)
  const [hovered, setHovered] = useState<Hovered>(null)
  // A node grows while it's edited, which can cover the ones below.
  const raisedIds = useMemo(
    () => new Set(getSelectedNodeIds(selection)),
    [selection],
  )
  const snapToGrid = useSettings((settings) => settings.snapToGrid)
  const edgeType = useSettings((settings) => settings.edgeType)
  const { visibleNodes, visibleNodeIds } = useFocusLayout({
    canvasRef,
    heightOf,
    focusSnapshotRef,
  })

  /** Pans to the selected node. Call it after an operation that selects one. */
  const revealSelection = useCallback(() => {
    if (useSettings.getState().focusBehavior === 'relayout') return
    const { document, selection } = store.getState().graph
    const id = getSelectedNodeIds(selection).at(-1)
    const node = document.nodes.find((candidate) => candidate.id === id)
    if (node) canvasRef.current?.reveal(getNodeRect(node, heightOf))
  }, [store, canvasRef, heightOf])

  const addChild = useCallback(
    (nodeId: string) => {
      if (run(ops.addChild(nodeId))) revealSelection()
    },
    [run, revealSelection],
  )

  const { connectionRef, dropTargetId, startConnection, cancelConnection } =
    useConnectionDrag({ canvasRef, heightOf, activeType, revealSelection })
  const flowOffsetRef = useEdgeFlow(canvasRef, hovered)
  const pointerEvents = useMindMapPointer({
    canvasRef,
    heightOf,
    activeType,
    visibleNodeIds,
    onHoverChange: setHovered,
  })
  const keyboardEvents = useMindMapKeyboard({
    visibleNodeIds,
    cancelConnection,
    revealSelection,
    onOpenHelp,
    onOpenSettings,
  })

  // New edges take the setting from getDefaults. This updates existing ones.
  useEffect(() => {
    run(ops.setEdgeType(edgeType))
  }, [run, edgeType])

  const drawUnderlay = useCallback(
    (ctx: CanvasRenderingContext2D, getPosition: GetPosition) =>
      drawEdges(ctx, {
        map: { ...map, nodes: placeNodes(visibleNodes, getPosition) },
        selection,
        hovered,
        connection: connectionRef.current,
        newEdgeType: edgeType,
        flowOffset: flowOffsetRef.current,
        heightOf,
      }),
    [
      map,
      visibleNodes,
      selection,
      hovered,
      connectionRef,
      edgeType,
      flowOffsetRef,
      heightOf,
    ],
  )

  const renderNode = useCallback(
    ({ id, type, data, appearance }: MindMapNode) => (
      <NodeView
        id={id}
        type={type}
        data={data}
        appearance={appearance}
        isDropTarget={dropTargetId === id}
        onAddChild={addChild}
        onPortPointerDown={startConnection}
      />
    ),
    [dropTargetId, addChild, startConnection],
  )

  return (
    <InfiniteCanvas
      ref={canvasRef}
      items={visibleNodes}
      renderItem={renderNode}
      raisedIds={raisedIds}
      itemGutter={NODE_GUTTER}
      isDragStepped={snapToGrid}
      grid={grid}
      scroll={scroll}
      {...pointerEvents}
      {...keyboardEvents}
      drawUnderlay={drawUnderlay}
      toolbar={
        <CanvasActions
          onOpenHelp={onOpenHelp}
          onOpenSettings={onOpenSettings}
        />
      }
    />
  )
})
