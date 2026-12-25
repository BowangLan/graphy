import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import { findNodeAt, type HeightOf } from '../../graph/layout'
import type { EdgeEnd, NodeType } from '../../graph/model'
import * as ops from '../../graph/operations'
import { useEventCallback } from '../../hooks/use-event-callback'
import type { Connection } from '../edges/draw-edges'
import type { PortPointerHandler } from '../nodes/NodePort'
import { useMindMapStore } from '../state/store'

const CLICK_DISTANCE = 4

type Options = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  /** The type of node to add. */
  activeType: NodeType
  revealSelection: () => void
}

/**
 * Dragging from a port connects to the node under the pointer, or adds one in
 * empty space. Clicking a port adds one next to it. Edges always run from an
 * output to an input, whichever one the drag starts from.
 */
export function useConnectionDrag({
  canvasRef,
  heightOf,
  activeType,
  revealSelection,
}: Options) {
  const store = useMindMapStore()
  /** Read while drawing, so moving the pointer doesn't re-render. */
  const connectionRef = useRef<Connection | null>(null)
  const cancelRef = useRef<(() => void) | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)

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
    const handle: HTMLElement = event.currentTarget
    const { pointerId, clientX, clientY } = event
    const from: EdgeEnd = { nodeId, portId: port.id }
    const isClick = (e: PointerEvent) =>
      Math.hypot(e.clientX - clientX, e.clientY - clientY) < CLICK_DISTANCE
    const findTarget = (point: Connection['pointer']) =>
      findNodeAt(store.getState().graph.document, point, heightOf)

    handle.setPointerCapture(pointerId)
    run(ops.selectNodes([nodeId]))

    const listeners = new AbortController()
    const { signal } = listeners
    const cancel = () => {
      listeners.abort()
      connectionRef.current = null
      cancelRef.current = null
      setDropTargetId(null)
      canvas.requestDraw()
    }
    cancelRef.current = cancel

    handle.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerId !== pointerId) return
        if (!connectionRef.current && isClick(e)) return
        const pointer = canvas.toWorld(e)
        connectionRef.current = { from, pointer }
        const target = findTarget(pointer)
        setDropTargetId(target && target.id !== nodeId ? target.id : null)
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
          if (run(ops.addAtPort(nodeId, port.id, activeType))) revealSelection()
          return
        }
        const point = canvas.toWorld(e)
        const target = findTarget(point)
        if (!target) {
          if (run(ops.addConnectedNode(from, point, { type: activeType }))) {
            revealSelection()
          }
        } else if (target.id !== nodeId) {
          run(ops.connectAt(from, target.id, point))
        }
      },
      { signal },
    )
    handle.addEventListener('lostpointercapture', cancel, { signal })
  })

  return { connectionRef, dropTargetId, startConnection, cancelConnection }
}
