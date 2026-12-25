import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import type { Point, Rect } from '../canvas/camera'
import { InfiniteCanvas, type CanvasHandle } from '../canvas/InfiniteCanvas'
import { ToolbarButton } from '../canvas/ToolbarButton'
import { KeyboardIcon } from '../components/ui/icons'
import { edgeTypes } from './edge-types'
import {
  center,
  contains,
  facingPort,
  findFreePosition,
  findInDirection,
  getAnchor,
  intersects,
  levelOut,
  nearestPort,
  placeByPort,
  type Anchor,
} from './geometry'
import { createNode, getNodeSpec } from './node-types'
import { NODE_GUTTER, NodeView } from './NodeView'
import { ShortcutsDialog } from './ShortcutsDialog'
import {
  createEdge,
  getParentEdge,
  getSelectedNodeIds,
  reducer,
  selectNodes,
  type MindMapState,
} from './state'
import type {
  EdgeEnd,
  MindMapDocument,
  MindMapEdge,
  MindMapNode,
  NodeType,
  Port,
} from './types'

const DEFAULT_NODE_TYPE: NodeType = 'text'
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

const hitTestContext = document.createElement('canvas').getContext('2d')!

function createInitialState(document: MindMapDocument): MindMapState {
  const [first] = document.nodes
  return {
    document,
    selection: first ? selectNodes([first.id]) : null,
    editing: null,
  }
}

export function MindMap({
  initialDocument,
}: {
  initialDocument: MindMapDocument
}) {
  const [state, dispatch] = useReducer(
    reducer,
    initialDocument,
    createInitialState,
  )
  const { document: map, selection, editing } = state
  const selectedIds = getSelectedNodeIds(selection)
  const canvasRef = useRef<CanvasHandle>(null)
  /** Nodes that stay selected while dragging a selection box. */
  const marqueeBaseRef = useRef<readonly string[]>([])
  /** The loose end of an edge being dragged out of a port. */
  const connectionRef = useRef<{ from: EdgeEnd; pointer: Point } | null>(null)
  const cancelConnectionRef = useRef<(() => void) | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const [isHelpOpen, setIsHelpOpen] = useState(false)

  useEffect(() => () => cancelConnectionRef.current?.(), [])

  const getRect = useCallback((node: MindMapNode): Rect => {
    const { size } = getNodeSpec(node.type)
    const measured = canvasRef.current?.getItemSize(node.id)
    return {
      x: node.x,
      y: node.y,
      width: size.width,
      height: measured ? measured.height - NODE_GUTTER * 2 : size.height,
    }
  }, [])

  const getEndAnchor = useCallback(
    ({ nodeId, portId }: EdgeEnd): Anchor | null => {
      const node = map.nodes.find((candidate) => candidate.id === nodeId)
      const port =
        node &&
        getNodeSpec(node.type).ports.find((candidate) => candidate.id === portId)
      return port ? getAnchor(getRect(node), port) : null
    },
    [map.nodes, getRect],
  )

  const getEdgePath = useCallback(
    (edge: MindMapEdge) => {
      const from = getEndAnchor(edge.from)
      const to = getEndAnchor(edge.to)
      return from && to && edgeTypes[edge.type].getPath(from, to)
    },
    [getEndAnchor],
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
      const from = connection && getEndAnchor(connection.from)
      if (from) {
        const to = {
          point: connection.pointer,
          direction: { x: -from.direction.x, y: -from.direction.y },
        }
        ctx.strokeStyle = color('muted')
        ctx.stroke(edgeTypes.curve.getPath(from, to))
      }
    },
    [map.edges, selection, getEdgePath, getEndAnchor],
  )

  const findNodeAt = (point: Point) =>
    // Later nodes are drawn on top.
    map.nodes.findLast((node) => contains(getRect(node), point))

  const findEdgeAt = (point: Point) => {
    hitTestContext.lineWidth =
      EDGE_HIT_WIDTH / (canvasRef.current?.getZoom() ?? 1)
    return map.edges.findLast((edge) => {
      const path = getEdgePath(edge)
      return path && hitTestContext.isPointInStroke(path, point.x, point.y)
    })
  }

  const selectNode = (node: MindMapNode) => {
    dispatch({ type: 'select', selection: selectNodes([node.id]) })
    canvasRef.current?.reveal(getRect(node))
  }

  /** Adds a node with the port facing `from` at `point`, then edits it. */
  const addConnectedNode = (
    from: EdgeEnd,
    direction: Point,
    point: Point,
    avoidOverlap: boolean,
  ) => {
    const { size, ports } = getNodeSpec(DEFAULT_NODE_TYPE)
    const port = facingPort(ports, direction)
    let position = placeByPort(size, port, point)
    if (avoidOverlap) {
      position = findFreePosition(
        { ...position, ...size },
        map.nodes.map(getRect),
        direction,
      )
    }
    const node = createNode(DEFAULT_NODE_TYPE, position)
    const edge = createEdge(from, { nodeId: node.id, portId: port.id })
    dispatch({ type: 'add-node', node, edge })
    canvasRef.current?.reveal(getRect(node))
  }

  const addChild = (parent: MindMapNode, fromPort?: Port) => {
    const { ports } = getNodeSpec(parent.type)
    let port = fromPort
    if (!port) {
      // Grow away from the parent's own parent. Roots use their first port.
      const inbound = getParentEdge(map, parent.id)?.to.portId
      const inboundPort = ports.find((candidate) => candidate.id === inbound)
      port = inboundPort ? facingPort(ports, inboundPort.direction) : ports[0]
    }
    const anchor = getAnchor(getRect(parent), port)
    addConnectedNode(
      { nodeId: parent.id, portId: port.id },
      port.direction,
      levelOut(anchor),
      true,
    )
  }

  const addSibling = (node: MindMapNode) => {
    const parentEdge = getParentEdge(map, node.id)
    const from = parentEdge && getEndAnchor(parentEdge.from)
    const to = parentEdge && getEndAnchor(parentEdge.to)
    if (!from || !to) {
      // The sibling of a root is another root.
      const { size } = getNodeSpec(DEFAULT_NODE_TYPE)
      const position = findFreePosition(
        { x: node.x, y: node.y, ...size },
        map.nodes.map(getRect),
        { x: 1, y: 0 },
      )
      const root = createNode(DEFAULT_NODE_TYPE, position)
      dispatch({ type: 'add-node', node: root })
      canvasRef.current?.reveal(getRect(root))
      return
    }
    // Starts on top of this node, then slides to the next free spot.
    addConnectedNode(parentEdge.from, from.direction, to.point, true)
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
    dispatch({ type: 'select', selection: selectNodes([node.id]) })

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
        const target = findNodeAt(pointer)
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
          addChild(node, port)
          return
        }
        const point = canvas.toWorld(e)
        const target = findNodeAt(point)
        if (!target) {
          addConnectedNode(from, port.direction, point, false)
        } else if (target.id !== node.id) {
          const { ports } = getNodeSpec(target.type)
          const toPort = nearestPort(getRect(target), ports, point)
          dispatch({
            type: 'connect',
            edge: createEdge(from, { nodeId: target.id, portId: toPort.id }),
          })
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
      if (event.key.toLowerCase() !== 'a' || event.shiftKey) return
      dispatch({
        type: 'select',
        selection: selectNodes(map.nodes.map(({ id }) => id)),
      })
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
      dispatch({ type: 'select', selection: null })
      event.preventDefault()
      return
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (!event.repeat) dispatch({ type: 'delete-selection' })
      event.preventDefault()
      return
    }

    // With several nodes selected, arrows continue from the latest one.
    const node = map.nodes.find(({ id }) => id === selectedIds.at(-1))
    if (!node) return
    // Adding applies to one node, and once per key press.
    const canAdd = selectedIds.length === 1 && !event.repeat

    if (event.key === 'Tab' && !event.shiftKey) {
      if (canAdd) addChild(node)
    } else if (event.key === 'Enter' && !event.shiftKey) {
      if (canAdd) addSibling(node)
    } else if (ARROWS[event.key]) {
      const next = findInDirection(
        getRect(node),
        map.nodes.map((candidate) => ({
          node: candidate,
          rect: getRect(candidate),
        })),
        ARROWS[event.key],
      )
      if (next) selectNode(next.node)
    } else {
      return
    }
    event.preventDefault()
  }

  const onSpaceTap = () => {
    const node = map.nodes.find(({ id }) => id === selectedIds[0])
    if (!node || selectedIds.length !== 1) return
    dispatch({ type: 'edit', id: node.id })
    canvasRef.current?.reveal(getRect(node))
  }

  const onDoubleClick = (nodeId: string | null, point: Point) => {
    if (nodeId) {
      dispatch({ type: 'edit', id: nodeId })
    } else if (!findEdgeAt(point)) {
      const { size } = getNodeSpec(DEFAULT_NODE_TYPE)
      const offset = center({ x: 0, y: 0, ...size })
      const node = createNode(DEFAULT_NODE_TYPE, {
        x: point.x - offset.x,
        y: point.y - offset.y,
      })
      dispatch({ type: 'add-node', node })
    }
  }

  const items = map.nodes.map((node) => ({
    id: node.id,
    x: node.x - NODE_GUTTER,
    y: node.y - NODE_GUTTER,
    content: (
      <NodeView
        node={node}
        isSelected={selectedIds.includes(node.id)}
        isActive={selectedIds.length === 1 && selectedIds[0] === node.id}
        isEditing={editing?.id === node.id}
        isDropTarget={dropTargetId === node.id}
        onChange={(data) => dispatch({ type: 'set-data', id: node.id, data })}
        onAppearanceChange={(change) =>
          dispatch({ type: 'set-appearance', id: node.id, change })
        }
        onAppearanceOpen={() => {
          if (!selectedIds.includes(node.id)) {
            dispatch({ type: 'select', selection: selectNodes([node.id]) })
          }
        }}
        onStopEditing={() => dispatch({ type: 'stop-editing', id: node.id })}
        onCancelEditing={() =>
          dispatch({ type: 'stop-editing', id: node.id, revert: true })
        }
        onAddChild={() => addChild(node)}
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
        onItemMove={(id, x, y) =>
          dispatch({
            type: 'move-node',
            id,
            x: x + NODE_GUTTER,
            y: y + NODE_GUTTER,
          })
        }
        onItemPress={(id, additive) => {
          if (additive) {
            dispatch({ type: 'toggle-node', id })
          } else if (!selectedIds.includes(id)) {
            dispatch({ type: 'select', selection: selectNodes([id]) })
          }
        }}
        onItemClick={(id, additive) => {
          // Pressing a selected node keeps the group, in case it's dragged.
          if (!additive) {
            dispatch({ type: 'select', selection: selectNodes([id]) })
          }
        }}
        onMarqueeStart={(additive) => {
          marqueeBaseRef.current = additive ? selectedIds : []
        }}
        onMarqueeChange={(rect) => {
          const base = marqueeBaseRef.current
          const hits = map.nodes
            .filter(
              (node) =>
                !base.includes(node.id) && intersects(rect, getRect(node)),
            )
            .map(({ id }) => id)
          dispatch({
            type: 'select',
            selection: selectNodes([...base, ...hits]),
          })
        }}
        onBackgroundClick={(point, additive) => {
          if (additive) return
          const edge = findEdgeAt(point)
          dispatch({
            type: 'select',
            selection: edge ? { kind: 'edge', id: edge.id } : null,
          })
        }}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
        onSpaceTap={onSpaceTap}
        drawUnderlay={drawEdges}
        toolbar={
          <ToolbarButton
            label="Keyboard shortcuts"
            onClick={() => setIsHelpOpen(true)}
          >
            <KeyboardIcon />
          </ToolbarButton>
        }
      />
      <ShortcutsDialog open={isHelpOpen} onOpenChange={setIsHelpOpen} />
      {map.nodes.length === 0 && (
        <p className="pointer-events-none fixed inset-0 flex items-center justify-center text-sm text-muted">
          Double-click to add a node
        </p>
      )}
    </>
  )
}
