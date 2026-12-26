import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import type { Point } from '../../geometry'
import { findNodeAt, type HeightOf } from '../../graph/layout'
import {
  isEntityNodeType,
  type EdgeEnd,
  type EntityProperty,
  type NodeType,
} from '../../graph/model'
import { getEntityTypeConfig } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { predictNextPatterns, type PredictedPattern } from '../../graph/queries'
import { useEventCallback } from '../../hooks/use-event-callback'
import type { Connection } from '../edges/draw-edges'
import type { PortPointerHandler } from '../nodes/NodePort'
import type { GhostSlotPreview } from '../overlays/draw-world-chrome'
import { useExploreStore } from '../state/explore'
import { useMindMapStore } from '../state/store'
import type { AxisLaneDropTarget, Placement } from './use-explore-controller'

const CLICK_DISTANCE = 4
const GHOST_CARD_WIDTH = 232
const GHOST_CARD_HALF_HEIGHT = 26

type Options = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  placementRef: RefObject<Placement | null>
  /** The type of node to add when no schema pattern is predicted. */
  activeType: NodeType
  revealSelection: () => void
  getAxisLaneAt?: (point: Point) => AxisLaneDropTarget | null
  ghostSlotRef?: RefObject<GhostSlotPreview | null>
}

/**
 * Dragging from a port connects to the node under the pointer, or predicts and
 * creates a schema-aware entity card in empty space (`1`/`2`/`3` cycles
 * predicted patterns; typing a letter switches to Magnetic Summon & Handshake).
 * Clicking a port adds one next to it.
 */
export function useConnectionDrag({
  canvasRef,
  heightOf,
  placementRef,
  activeType,
  revealSelection,
  getAxisLaneAt,
  ghostSlotRef: externalGhostSlotRef,
}: Options) {
  const store = useMindMapStore()
  /** Read while drawing, so moving the pointer doesn't re-render. */
  const connectionRef = useRef<Connection | null>(null)
  const internalGhostSlotRef = useRef<GhostSlotPreview | null>(null)
  const ghostSlotRef = externalGhostSlotRef ?? internalGhostSlotRef
  const cancelRef = useRef<(() => void) | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const [isConnecting, setIsConnecting] = useState(false)

  useEffect(() => () => cancelRef.current?.(), [])

  /** Returns whether there was a connection to cancel. */
  const cancelConnection = useCallback(() => {
    if (!cancelRef.current) return false
    cancelRef.current()
    return true
  }, [])

  const startConnection = useEventCallback<
    Parameters<PortPointerHandler>,
    void
  >((nodeId, port, event) => {
    if (event.button !== 0) return
    event.stopPropagation()
    cancelConnection()

    const canvas = canvasRef.current!
    const { run } = store.getState()
    const doc = store.getState().graph.document
    const sourceNode = doc.nodes.find((node) => node.id === nodeId)
    if (!sourceNode) return

    const handle: HTMLElement = event.currentTarget
    const { pointerId, clientX, clientY } = event
    const from: EdgeEnd = { nodeId, portId: port.id }
    const direction: 'out' | 'in' = port.role === 'output' ? 'out' : 'in'

    const predicted: PredictedPattern[] = predictNextPatterns(
      doc,
      sourceNode.type,
      direction,
    )
      .filter((pattern) => isEntityNodeType(pattern.targetType))
      .slice(0, 3)

    let patternIndex = 0
    let lastPointer: Point | null = null

    const getGhostTopLeft = (pointer: Point): Point => ({
      x: direction === 'out' ? pointer.x : pointer.x - GHOST_CARD_WIDTH,
      y: pointer.y - GHOST_CARD_HALF_HEIGHT,
    })

    const updateGhostPreview = (pointer: Point, hasTarget: boolean) => {
      if (hasTarget) {
        ghostSlotRef.current = null
        return
      }
      const currentDoc = store.getState().graph.document
      const pattern = predicted[patternIndex]
      const targetType: NodeType = pattern ? pattern.targetType : activeType
      const typeConfig = getEntityTypeConfig(currentDoc.entityTypes, targetType)
      const typeLabel =
        typeConfig?.label ??
        (targetType === 'text' ? 'Note' : targetType.replace(/^entity:/, ''))
      const cycleHint =
        predicted.length > 1
          ? `[1–${predicted.length}] Cycle · Type to Summon`
          : 'Release to Create · Type to Summon'
      ghostSlotRef.current = {
        point: getGhostTopLeft(pointer),
        label: `New ${typeLabel}`,
        verb: pattern?.verb ?? '',
        colorToken:
          typeConfig && typeConfig.colorMode !== 'none'
            ? typeConfig.color
            : undefined,
        cycleHint,
      }
    }

    const isClick = (e: PointerEvent) =>
      Math.hypot(e.clientX - clientX, e.clientY - clientY) < CLICK_DISTANCE
    const findTarget = (point: Connection['pointer']) => {
      const placement = placementRef.current
      return placement
        ? findNodeAt(placement.nodes, point, heightOf, placement.widthOf)
        : undefined
    }
    /** Where the map would have a point that's shown next to a node. */
    const toMap = (point: Point, nextToId: string): Point => {
      const shown = placementRef.current?.byId.get(nextToId)
      const node = store
        .getState()
        .graph.document.nodes.find(({ id }) => id === nextToId)
      return shown && node
        ? { x: point.x + node.x - shown.x, y: point.y + node.y - shown.y }
        : point
    }

    handle.setPointerCapture(pointerId)
    run(ops.selectNodes([nodeId]))

    const listeners = new AbortController()
    const { signal } = listeners
    const cancel = () => {
      listeners.abort()
      connectionRef.current = null
      ghostSlotRef.current = null
      cancelRef.current = null
      setDropTargetId(null)
      setIsConnecting(false)
      canvas.requestDraw()
    }
    cancelRef.current = cancel

    window.addEventListener(
      'keydown',
      (e) => {
        if (!connectionRef.current) return
        if (e.metaKey || e.ctrlKey || e.altKey) return

        if (e.key === '1' || e.key === '2' || e.key === '3') {
          const nextIdx = Number(e.key) - 1
          if (nextIdx < predicted.length) {
            patternIndex = nextIdx
            if (lastPointer) {
              const target = findTarget(lastPointer)
              updateGhostPreview(
                lastPointer,
                Boolean(target && target.id !== nodeId),
              )
              canvas.requestDraw()
            }
            e.preventDefault()
          }
          return
        }

        if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
          e.preventDefault()
          const initialVerb = predicted[patternIndex]?.verb ?? ''
          cancel()
          useExploreStore.getState().openSummon({
            sourceId: nodeId,
            portId: port.id,
            direction,
            query: e.key,
            verb: initialVerb,
          })
        }
      },
      { signal },
    )

    handle.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerId !== pointerId) return
        if (!connectionRef.current && isClick(e)) return
        const pointer = canvas.toWorld(e)
        lastPointer = pointer
        if (!connectionRef.current) setIsConnecting(true)
        connectionRef.current = { from, pointer }
        const target = findTarget(pointer)
        const hasTarget = Boolean(target && target.id !== nodeId)
        setDropTargetId(hasTarget ? target!.id : null)
        updateGhostPreview(pointer, hasTarget)
        canvas.requestDraw()
      },
      { signal },
    )
    handle.addEventListener(
      'pointerup',
      (e) => {
        if (e.pointerId !== pointerId) return
        const isDrag = connectionRef.current !== null
        const activePattern = predicted[patternIndex]
        cancel()
        if (!isDrag) {
          if (run(ops.addAtPort(nodeId, port.id, activeType))) revealSelection()
          return
        }
        const point = canvas.toWorld(e)
        const target = findTarget(point)
        if (!target) {
          const targetType: NodeType = activePattern
            ? activePattern.targetType
            : activeType
          if (isEntityNodeType(targetType)) {
            const properties: EntityProperty[] = []
            const lane = getAxisLaneAt?.(point)
            if (
              lane &&
              lane.entityType === targetType &&
              lane.value !== null
            ) {
              properties.push({ key: lane.propertyKey, value: lane.value })
            }
            if (activePattern) {
              for (const key of activePattern.defaultKeys.slice(0, 3)) {
                if (!properties.some((p) => p.key === key)) {
                  properties.push({ key, value: '' })
                }
              }
            }
            if (
              run(
                ops.createEntityAndConnect(nodeId, direction, {
                  type: targetType,
                  label: '',
                  properties,
                  edgeLabel: activePattern?.verb || undefined,
                  position: toMap(getGhostTopLeft(point), nodeId),
                }),
              )
            ) {
              revealSelection()
            }
          } else if (
            run(
              ops.addConnectedNode(from, toMap(point, nodeId), {
                type: targetType,
              }),
            )
          ) {
            revealSelection()
          }
        } else if (target.id !== nodeId) {
          run(ops.connectAt(from, target.id, toMap(point, target.id)))
        }
      },
      { signal },
    )
    handle.addEventListener('lostpointercapture', cancel, { signal })
  })

  return {
    connectionRef,
    ghostSlotRef,
    dropTargetId,
    isConnecting,
    startConnection,
    cancelConnection,
  }
}
