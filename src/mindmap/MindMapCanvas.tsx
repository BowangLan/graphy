import { memo, useCallback, useEffect, type RefObject } from 'react'
import { InfiniteCanvas } from '../canvas/InfiniteCanvas'
import type { CanvasHandle } from '../canvas/types'
import { getNodeRect, type HeightOf } from '../graph/layout'
import type { MindMapNode, NodeType } from '../graph/model'
import * as ops from '../graph/operations'
import { getSelectedNodeIds } from '../graph/state'
import { drawEdges } from './edges/draw-edges'
import { useConnectionDrag } from './hooks/use-connection-drag'
import { useEdgeFlow } from './hooks/use-edge-flow'
import { useMindMapKeyboard } from './hooks/use-mind-map-keyboard'
import { useMindMapPointer } from './hooks/use-mind-map-pointer'
import { useSelectionRepaint } from './hooks/use-selection-repaint'
import { NODE_GUTTER } from './nodes/gutter'
import { NodeView } from './nodes/NodeView'
import { useSettings } from './state/settings'
import { useGraph, useMindMapStore } from './state/store'
import { CanvasActions } from './toolbar/CanvasActions'

type Props = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  /** The type of node to add. */
  activeType: NodeType
  onOpenHelp: () => void
  onOpenSettings: () => void
}

/** Turns input into graph operations, and draws the result. */
export const MindMapCanvas = memo(function MindMapCanvas({
  canvasRef,
  heightOf,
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
  const edgeType = useSettings((settings) => settings.edgeType)

  /** Pans to the selected node. Call it after an operation that selects one. */
  const revealSelection = useCallback(() => {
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
  const flowOffsetRef = useEdgeFlow(canvasRef)
  useSelectionRepaint(canvasRef, selection)
  const pointerEvents = useMindMapPointer({ canvasRef, heightOf, activeType })
  const keyboardEvents = useMindMapKeyboard({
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
    (ctx: CanvasRenderingContext2D) =>
      drawEdges(ctx, {
        map,
        selection,
        connection: connectionRef.current,
        newEdgeType: edgeType,
        flowOffset: flowOffsetRef.current,
        heightOf,
      }),
    [map, selection, connectionRef, edgeType, flowOffsetRef, heightOf],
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
      items={map.nodes}
      renderItem={renderNode}
      itemGutter={NODE_GUTTER}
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
