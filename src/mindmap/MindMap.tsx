import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import { GRID_SIZE } from '../canvas/grid'
import { InfiniteCanvas, type CanvasHandle } from '../canvas/InfiniteCanvas'
import { ToolbarButton } from '../canvas/ToolbarButton'
import { KeyboardIcon, SettingsIcon } from '../components/ui/icons'
import type { Point } from '../geometry'
import {
  findNodeAt,
  getEndAnchor,
  getNodeRect,
  type HeightOf,
} from '../graph/layout'
import type {
  EdgeEnd,
  MindMapDocument,
  MindMapEdge,
  MindMapNode,
  Port,
} from '../graph/model'
import * as ops from '../graph/operations'
import { getSelectedNodeIds } from '../graph/state'
import { edgeTypes } from './edge-types'
import { NODE_GUTTER, NodeView } from './NodeView'
import { useSettings } from './settings'
import { SettingsSheet } from './SettingsSheet'
import { ShortcutsDialog } from './ShortcutsDialog'
import {
  createMindMapStore,
  MindMapStoreContext,
  useGraph,
  useMindMapStore,
  useRun,
} from './store'

const EDGE_WIDTH = 1.5
/** Screen pixels, so edges are as easy to hit at any zoom. */
const EDGE_HIT_WIDTH = 12
const CLICK_DISTANCE = 4

const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

const snap = (value: number) => Math.round(value / GRID_SIZE) * GRID_SIZE

const getDefaults = () => {
  const { newNodeColor, edgeType } = useSettings.getState()
  return { nodeColor: newNodeColor === 'none' ? null : newNodeColor, edgeType }
}

const hitTestContext = document.createElement('canvas').getContext('2d')!

export function MindMap({
  initialDocument,
}: {
  initialDocument: MindMapDocument
}) {
  const canvasRef = useRef<CanvasHandle>(null)
  const heightOf = useCallback<HeightOf>((id) => {
    const size = canvasRef.current?.getItemSize(id)
    return size ? size.height - NODE_GUTTER * 2 : undefined
  }, [])
  // The store only calls heightOf when it runs an operation, never in render.
  // oxlint-disable-next-line react/refs
  const [store] = useState(() =>
    createMindMapStore(initialDocument, heightOf, getDefaults),
  )
  return (
    <MindMapStoreContext value={store}>
      <MindMapCanvas canvasRef={canvasRef} heightOf={heightOf} />
    </MindMapStoreContext>
  )
}

/** Turns input into graph operations, and draws the result. */
function MindMapCanvas({
  canvasRef,
  heightOf,
}: {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
}) {
  const store = useMindMapStore()
  const run = useRun()
  const map = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)
  const selectedIds = getSelectedNodeIds(selection)
  const { grid, snapToGrid, scroll, edgeType } = useSettings()
  /** Nodes that stay selected while dragging a selection box. */
  const marqueeBaseRef = useRef<readonly string[]>([])
  /** The loose end of an edge being dragged out of a port. */
  const connectionRef = useRef<{ from: EdgeEnd; pointer: Point } | null>(null)
  const cancelConnectionRef = useRef<(() => void) | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)

  useEffect(() => () => cancelConnectionRef.current?.(), [])

  // New edges take the setting from getDefaults. This updates existing ones.
  useEffect(() => {
    run(ops.setEdgeType(edgeType))
  }, [run, edgeType])

  const getEdgePath = useCallback(
    (edge: MindMapEdge) => {
      const from = getEndAnchor(map, edge.from, heightOf)
      const to = getEndAnchor(map, edge.to, heightOf)
      return from && to && edgeTypes[edge.type].getPath(from, to)
    },
    [map, heightOf],
  )

  const drawEdges = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      const style = getComputedStyle(ctx.canvas)
      const color = (name: string) => style.getPropertyValue(`--color-${name}`)
      ctx.lineWidth = EDGE_WIDTH

      for (const edge of map.edges) {
        const path = getEdgePath(edge)
        if (!path) continue
        const isSelected = selection?.kind === 'edge' && selection.id === edge.id
        ctx.strokeStyle = color(isSelected ? 'foreground' : 'border-strong')
        ctx.stroke(path)
      }

      const connection = connectionRef.current
      const from = connection && getEndAnchor(map, connection.from, heightOf)
      if (from) {
        const to = {
          point: connection.pointer,
          direction: { x: -from.direction.x, y: -from.direction.y },
        }
        ctx.strokeStyle = color('muted')
        ctx.stroke(edgeTypes[edgeType].getPath(from, to))
      }
    },
    [map, selection, getEdgePath, heightOf, edgeType],
  )

  const findEdgeAt = (point: Point) => {
    hitTestContext.lineWidth =
      EDGE_HIT_WIDTH / (canvasRef.current?.getZoom() ?? 1)
    return map.edges.findLast((edge) => {
      const path = getEdgePath(edge)
      return path && hitTestContext.isPointInStroke(path, point.x, point.y)
    })
  }

  /** Pans to the selected node. Call it after an operation that selects one. */
  const revealSelection = () => {
    const { document, selection } = store.getState().graph
    const id = getSelectedNodeIds(selection).at(-1)
    const node = document.nodes.find((candidate) => candidate.id === id)
    if (node) canvasRef.current?.reveal(getNodeRect(node, heightOf))
  }

  const onPortPointerDown = (
    node: MindMapNode,
    port: Port,
    event: ReactPointerEvent<HTMLElement>,
  ) => {
    if (event.button !== 0) return
    event.stopPropagation()
    cancelConnectionRef.current?.()

    const canvas = canvasRef.current!
    const handle: HTMLElement = event.currentTarget
    const { pointerId, clientX, clientY } = event
    const from: EdgeEnd = { nodeId: node.id, portId: port.id }
    const isClick = (e: PointerEvent) =>
      Math.hypot(e.clientX - clientX, e.clientY - clientY) < CLICK_DISTANCE

    handle.setPointerCapture(pointerId)
    run(ops.selectNodes([node.id]))

    const listeners = new AbortController()
    const { signal } = listeners
    const cancel = () => {
      listeners.abort()
      connectionRef.current = null
      cancelConnectionRef.current = null
      setDropTargetId(null)
      canvas.requestDraw()
    }
    cancelConnectionRef.current = cancel

    handle.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerId !== pointerId) return
        if (!connectionRef.current && isClick(e)) return
        const pointer = canvas.toWorld(e)
        connectionRef.current = { from, pointer }
        const target = findNodeAt(map, pointer, heightOf)
        setDropTargetId(target && target.id !== node.id ? target.id : null)
        canvas.requestDraw()
      },
      { signal },
    )
    handle.addEventListener(
      'pointerup',
      (e) => {
        if (e.pointerId !== pointerId) return
        const isDrag = connectionRef.current !== null
        cancel()
        if (!isDrag) {
          if (run(ops.addChild(node.id, port.id))) revealSelection()
          return
        }
        const point = canvas.toWorld(e)
        const target = findNodeAt(map, point, heightOf)
        if (!target) {
          if (run(ops.addConnectedNode(from, point))) revealSelection()
        } else if (target.id !== node.id) {
          run(ops.connectAt(from, target.id, point))
        }
      },
      { signal },
    )
    handle.addEventListener('lostpointercapture', cancel, { signal })
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && cancelConnectionRef.current) {
      cancelConnectionRef.current()
      event.preventDefault()
      return
    }
    if (event.ctrlKey || event.metaKey) {
      if (event.key === ',') {
        setIsSettingsOpen(true)
        event.preventDefault()
        return
      }
      if (event.key.toLowerCase() !== 'a' || event.shiftKey) return
      run(ops.selectAll())
      event.preventDefault()
      return
    }
    if (event.key === '?') {
      setIsHelpOpen(true)
      event.preventDefault()
      return
    }
    if (!selection) return

    if (event.key === 'Escape') {
      run(ops.select(null))
      event.preventDefault()
      return
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (!event.repeat) run(ops.deleteSelection())
      event.preventDefault()
      return
    }

    // With several nodes selected, arrows continue from the latest one.
    const id = selectedIds.at(-1)
    if (!id) return
    // Adding applies to one node, and once per key press.
    const canAdd = selectedIds.length === 1 && !event.repeat

    if (event.key === 'Tab' && !event.shiftKey) {
      if (canAdd && run(ops.addChild(id))) revealSelection()
    } else if (event.key === 'Enter' && !event.shiftKey) {
      if (canAdd && run(ops.addSibling(id))) revealSelection()
    } else if (ARROWS[event.key]) {
      if (run(ops.selectInDirection(ARROWS[event.key]))) revealSelection()
    } else {
      return
    }
    event.preventDefault()
  }

  const onSpaceTap = () => {
    if (selectedIds.length !== 1) return
    if (run(ops.edit(selectedIds[0]))) revealSelection()
  }

  const onDoubleClick = (nodeId: string | null, point: Point) => {
    if (nodeId) {
      run(ops.edit(nodeId))
    } else if (!findEdgeAt(point)) {
      run(ops.addNodeAt(point))
    }
  }

  const items = map.nodes.map((node) => ({
    id: node.id,
    x: node.x - NODE_GUTTER,
    y: node.y - NODE_GUTTER,
    content: (
      <NodeView
        node={node}
        isDropTarget={dropTargetId === node.id}
        onAddChild={() => {
          if (run(ops.addChild(node.id))) revealSelection()
        }}
        onPortPointerDown={(port, event) =>
          onPortPointerDown(node, port, event)
        }
      />
    ),
  }))

  return (
    <>
      <InfiniteCanvas
        ref={canvasRef}
        items={items}
        grid={grid}
        scroll={scroll}
        onItemMove={(id, itemX, itemY) => {
          const x = itemX + NODE_GUTTER
          const y = itemY + NODE_GUTTER
          run(
            snapToGrid
              ? ops.moveNode(id, snap(x), snap(y))
              : ops.moveNode(id, x, y),
          )
        }}
        onItemPress={(id, additive) => {
          if (additive) {
            run(ops.toggleNode(id))
          } else if (!selectedIds.includes(id)) {
            run(ops.selectNodes([id]))
          }
        }}
        onItemClick={(id, additive) => {
          // Pressing a selected node keeps the group, in case it's dragged.
          if (!additive) run(ops.selectNodes([id]))
        }}
        onMarqueeStart={(additive) => {
          marqueeBaseRef.current = additive ? selectedIds : []
        }}
        onMarqueeChange={(rect) =>
          run(ops.selectInRect(rect, marqueeBaseRef.current))
        }
        onBackgroundClick={(point, additive) => {
          if (additive) return
          const edge = findEdgeAt(point)
          run(ops.select(edge ? { kind: 'edge', id: edge.id } : null))
        }}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
        onSpaceTap={onSpaceTap}
        drawUnderlay={drawEdges}
        toolbar={
          <>
            <ToolbarButton
              label="Keyboard shortcuts"
              onClick={() => setIsHelpOpen(true)}
            >
              <KeyboardIcon />
            </ToolbarButton>
            <ToolbarButton
              label="Settings"
              onClick={() => setIsSettingsOpen(true)}
            >
              <SettingsIcon />
            </ToolbarButton>
          </>
        }
      />
      <ShortcutsDialog open={isHelpOpen} onOpenChange={setIsHelpOpen} />
      <SettingsSheet open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
      {map.nodes.length === 0 && (
        <p className="pointer-events-none fixed inset-0 flex items-center justify-center text-sm text-muted">
          Double-click to add a node
        </p>
      )}
    </>
  )
}
