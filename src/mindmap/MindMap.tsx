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
import { Button } from '../components/ui/button'
import { cn } from '../components/ui/cn'
import { KeyboardIcon, SettingsIcon } from '../components/ui/icons'
import { Input } from '../components/ui/input'
import { Select } from '../components/ui/select'
import type { Point } from '../geometry'
import {
  findNodeAt,
  getEndAnchor,
  getNodeRect,
  type HeightOf,
} from '../graph/layout'
import type {
  EdgeEnd,
  EntityTypeConfig,
  MindMapDocument,
  MindMapEdge,
  MindMapNode,
  NodeType,
  Port,
} from '../graph/model'
import { DEFAULT_NODE_TYPE } from '../graph/node-types'
import * as ops from '../graph/operations'
import { GRAPH_PRESETS } from '../graph/presets'
import { getSelectedNodeIds } from '../graph/state'
import { Icon } from '../icons/Icon'
import { getColorValue } from './appearance'
import { edgeTypes } from './edge-types'
import { EntityTypesSheet } from './EntityTypesSheet'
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
const HIGHLIGHT_EDGE_WIDTH = 2
/** Dash pattern [dash, gap] and speed (world px/s) for flowing connected edges. */
const FLOW_DASH: [number, number] = [6, 8]
const FLOW_CYCLE = FLOW_DASH[0] + FLOW_DASH[1]
const FLOW_SPEED = 28
/** Matches the 200ms node expand/collapse CSS transition with a small buffer. */
const NODE_TRANSITION_MS = 240
/** Screen pixels, so edges are as easy to hit at any zoom. */
const EDGE_HIT_WIDTH = 12
const CLICK_DISTANCE = 4
const EMPTY_ENTITY_TYPES: readonly EntityTypeConfig[] = []

const PRESET_OPTIONS = GRAPH_PRESETS.map((preset) => ({
  value: preset.id,
  label: preset.name,
}))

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
  initialPresetId,
}: {
  initialDocument: MindMapDocument
  initialPresetId?: string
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
      <MindMapCanvas
        canvasRef={canvasRef}
        heightOf={heightOf}
        initialPresetId={initialPresetId}
      />
    </MindMapStoreContext>
  )
}

/** Turns input into graph operations, and draws the result. */
function MindMapCanvas({
  canvasRef,
  heightOf,
  initialPresetId,
}: {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  initialPresetId?: string
}) {
  const store = useMindMapStore()
  const run = useRun()
  const map = useGraph((graph) => graph.document)
  const entityTypes = map.entityTypes ?? EMPTY_ENTITY_TYPES
  const selection = useGraph((graph) => graph.selection)
  const selectedIds = getSelectedNodeIds(selection)
  const selectedEdge =
    selection?.kind === 'edge'
      ? map.edges.find((edge) => edge.id === selection.id)
      : undefined
  const { grid, snapToGrid, scroll, edgeType } = useSettings()
  /** Nodes that stay selected while dragging a selection box. */
  const marqueeBaseRef = useRef<readonly string[]>([])
  /** The loose end of an edge being dragged out of a port. */
  const connectionRef = useRef<{ from: EdgeEnd; pointer: Point } | null>(null)
  const cancelConnectionRef = useRef<(() => void) | null>(null)
  const flowOffsetRef = useRef(0)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isTypesOpen, setIsTypesOpen] = useState(false)
  const [presetId, setPresetId] = useState(
    initialPresetId ?? GRAPH_PRESETS[0].id,
  )
  const [activeType, setActiveType] = useState<NodeType>(
    () => entityTypes[0]?.type ?? DEFAULT_NODE_TYPE,
  )

  // Keep activeType valid when presets or entity types change.
  const effectiveActiveType: NodeType =
    activeType === 'text' || entityTypes.some((e) => e.type === activeType)
      ? activeType
      : (entityTypes[0]?.type ?? DEFAULT_NODE_TYPE)

  const hasConnectedEdges =
    selectedIds.length > 0 &&
    map.edges.some(
      (edge) =>
        selectedIds.includes(edge.from.nodeId) ||
        selectedIds.includes(edge.to.nodeId),
    )

  useEffect(() => () => cancelConnectionRef.current?.(), [])

  // Repaint the canvas across node expand/collapse transitions so HTML-in-Canvas
  // and connected edge anchors animate smoothly.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frameId = 0
    const start = performance.now()
    const tick = (now: number) => {
      canvasRef.current?.requestDraw()
      if (now - start < NODE_TRANSITION_MS) {
        frameId = requestAnimationFrame(tick)
      }
    }
    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [selection, canvasRef])

  // Animate dashes along edges connected to the selected node(s).
  useEffect(() => {
    if (!hasConnectedEdges) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frameId = 0
    let lastTime = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 100)
      lastTime = now
      flowOffsetRef.current =
        (flowOffsetRef.current + (dt / 1000) * FLOW_SPEED) % FLOW_CYCLE
      canvasRef.current?.requestDraw()
      frameId = requestAnimationFrame(tick)
    }
    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [hasConnectedEdges, canvasRef])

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
      const color = (name: string) =>
        style.getPropertyValue(`--color-${name}`).trim()
      const selectedNodeSet = new Set(getSelectedNodeIds(selection))
      const nodeById = new Map(map.nodes.map((node) => [node.id, node]))
      const defaultStroke = color('border-strong')
      const foreground = color('foreground')

      const getEndpointColor = (nodeId: string, fallback: string) => {
        const node = nodeById.get(nodeId)
        if (!node || node.appearance.colorMode === 'none') return fallback
        return color(`node-${node.appearance.color}`) || fallback
      }

      const makeEdgeGradient = (
        fromPoint: Point,
        toPoint: Point,
        fromColor: string,
        toColor: string,
      ) => {
        if (fromColor === toColor) return fromColor
        const gradient = ctx.createLinearGradient(
          fromPoint.x,
          fromPoint.y,
          toPoint.x,
          toPoint.y,
        )
        gradient.addColorStop(0, fromColor)
        gradient.addColorStop(1, toColor)
        return gradient
      }

      ctx.lineWidth = EDGE_WIDTH

      for (const edge of map.edges) {
        const from = getEndAnchor(map, edge.from, heightOf)
        const to = getEndAnchor(map, edge.to, heightOf)
        if (!from || !to) continue
        const spec = edgeTypes[edge.type]
        const path = spec.getPath(from, to)
        const isSelected = selection?.kind === 'edge' && selection.id === edge.id
        const isConnected =
          selectedNodeSet.has(edge.from.nodeId) ||
          selectedNodeSet.has(edge.to.nodeId)

        const fromNode = nodeById.get(edge.from.nodeId)
        const toNode = nodeById.get(edge.to.nodeId)
        const hasNodeColor =
          fromNode?.appearance.colorMode !== 'none' ||
          toNode?.appearance.colorMode !== 'none'

        const baseFallback = isSelected ? foreground : defaultStroke
        const edgeStroke = hasNodeColor
          ? makeEdgeGradient(
              from.point,
              to.point,
              getEndpointColor(edge.from.nodeId, baseFallback),
              getEndpointColor(edge.to.nodeId, baseFallback),
            )
          : baseFallback

        if (isConnected) {
          // Solid muted gradient base + bright flowing gradient dashes from source to target.
          ctx.save()
          ctx.lineWidth = EDGE_WIDTH
          ctx.strokeStyle = edgeStroke
          ctx.globalAlpha = hasNodeColor ? 0.35 : 1
          ctx.stroke(path)
          ctx.restore()

          ctx.save()
          ctx.lineWidth = HIGHLIGHT_EDGE_WIDTH
          ctx.strokeStyle = hasNodeColor
            ? makeEdgeGradient(
                from.point,
                to.point,
                getEndpointColor(edge.from.nodeId, foreground),
                getEndpointColor(edge.to.nodeId, foreground),
              )
            : foreground
          ctx.setLineDash(FLOW_DASH)
          ctx.lineDashOffset = -flowOffsetRef.current
          ctx.stroke(path)
          ctx.restore()
        } else {
          ctx.save()
          ctx.lineWidth = isSelected ? HIGHLIGHT_EDGE_WIDTH : EDGE_WIDTH
          ctx.strokeStyle = edgeStroke
          ctx.globalAlpha = !isSelected && hasNodeColor ? 0.5 : 1
          ctx.stroke(path)
          ctx.restore()
        }

        if (edge.label) {
          const isHighlighted = isSelected || isConnected
          const mid = spec.getMidpoint(from, to)
          ctx.font = `500 10px ${style.fontFamily}`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          const metrics = ctx.measureText(edge.label)
          const padX = 4
          const height = 16
          const width = metrics.width + padX * 2
          ctx.fillStyle = color('surface')
          ctx.fillRect(mid.x - width / 2, mid.y - height / 2, width, height)
          ctx.strokeStyle = color(isHighlighted ? 'foreground' : 'border')
          ctx.lineWidth = 1
          ctx.strokeRect(mid.x - width / 2, mid.y - height / 2, width, height)
          ctx.fillStyle = color(isHighlighted ? 'foreground' : 'muted')
          ctx.fillText(edge.label, mid.x, mid.y + 0.5)
          ctx.lineWidth = EDGE_WIDTH
        }
      }

      const connection = connectionRef.current
      const from = connection && getEndAnchor(map, connection.from, heightOf)
      if (from) {
        const to = {
          point: connection.pointer,
          direction: { x: -from.direction.x, y: -from.direction.y },
        }
        const muted = color('muted')
        ctx.strokeStyle = makeEdgeGradient(
          from.point,
          to.point,
          getEndpointColor(connection.from.nodeId, muted),
          muted,
        )
        ctx.stroke(edgeTypes[edgeType].getPath(from, to))
      }
    },
    [map, selection, heightOf, edgeType],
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

  const handlePresetChange = (nextPresetId: string) => {
    const preset = GRAPH_PRESETS.find((entry) => entry.id === nextPresetId)
    if (!preset) return
    const nextDoc = preset.createDocument()
    setPresetId(nextPresetId)
    setActiveType(nextDoc.entityTypes?.[0]?.type ?? DEFAULT_NODE_TYPE)
    run(ops.loadDocument(nextDoc))
    run(ops.setEdgeType(edgeType))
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
          if (run(ops.addChild(node.id, port.id, effectiveActiveType))) {
            revealSelection()
          }
          return
        }
        const point = canvas.toWorld(e)
        const target = findNodeAt(map, point, heightOf)
        if (!target) {
          if (
            run(ops.addConnectedNode(from, point, { type: effectiveActiveType }))
          ) {
            revealSelection()
          }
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
      run(ops.addNodeAt(point, effectiveActiveType))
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

      <div className="pointer-events-none fixed top-4 right-4 left-4 z-10 flex flex-wrap items-center justify-between gap-1.5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <Select
            aria-label="Graph preset"
            options={PRESET_OPTIONS}
            value={presetId}
            onValueChange={handlePresetChange}
            className="w-44"
          />

          <div className="flex flex-wrap items-center border border-border bg-surface">
            {entityTypes.map((entity) => {
              const isActive = effectiveActiveType === entity.type
              const accent =
                entity.colorMode === 'none'
                  ? undefined
                  : getColorValue(entity.color)
              return (
                <button
                  key={entity.type}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setActiveType(entity.type)}
                  title={`Double-click canvas to add ${entity.label}`}
                  className={cn(
                    'flex h-8 items-center gap-1.5 border-r border-border px-2.5 text-sm font-medium text-muted transition-colors last:border-r-0 hover:bg-hover hover:text-foreground',
                    isActive && 'bg-hover text-foreground',
                  )}
                >
                  <span
                    className="flex shrink-0 items-center"
                    style={{ color: accent }}
                  >
                    <Icon name={entity.icon} size={13} />
                  </span>
                  <span>{entity.label}</span>
                </button>
              )
            })}
            <Button
              variant="ghost"
              size="default"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setIsTypesOpen(true)}
              className="border-l border-border px-2.5 text-sm"
            >
              <Icon name="settings" size={13} />
              Types
            </Button>
          </div>
        </div>

        {selectedEdge && (
          <div className="pointer-events-auto flex items-center gap-1.5 border border-border bg-surface px-2 py-1">
            <span className="text-sm text-muted">Relation</span>
            <Input
              aria-label="Relationship label"
              placeholder="e.g. DEPENDS_ON"
              value={selectedEdge.label ?? ''}
              onChange={(event) =>
                run(ops.setEdgeLabel(selectedEdge.id, event.target.value))
              }
              className="h-6 w-36 px-1.5 text-sm"
            />
          </div>
        )}
      </div>

      <EntityTypesSheet open={isTypesOpen} onOpenChange={setIsTypesOpen} />
      <ShortcutsDialog open={isHelpOpen} onOpenChange={setIsHelpOpen} />
      <SettingsSheet open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
      {map.nodes.length === 0 && (
        <p className="pointer-events-none fixed inset-0 flex items-center justify-center text-base text-muted">
          Double-click to add a node
        </p>
      )}
    </>
  )
}
