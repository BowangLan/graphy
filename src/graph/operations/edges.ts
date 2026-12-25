import { Effect } from 'effect'
import type { Point } from '../../geometry'
import { nearestPort } from '../geometry'
import { getNodeRect } from '../layout'
import type { EdgeEnd, EdgeType, MindMapEdge, Port } from '../model'
import { getMatchingPorts, getNodeSpec } from '../node-types'
import {
  ConnectionRejected,
  EdgeNotFound,
  findNode,
  findPort,
  GraphEnvironment,
  type NodeNotFound,
  type Operation,
  type PortNotFound,
} from '../operation'

export const createEdge = (
  id: string,
  type: EdgeType,
  from: EdgeEnd,
  to: EdgeEnd,
  label?: string,
): MindMapEdge =>
  label ? { id, type, from, to, label } : { id, type, from, to }

/** Sets or clears an edge's relationship label. */
export const setEdgeLabel = (
  id: string,
  label: string,
): Operation<EdgeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const { document } = state
    if (!document.edges.some((edge) => edge.id === id)) {
      return yield* new EdgeNotFound({ id })
    }
    const trimmed = label.trim()
    return {
      ...state,
      document: {
        ...document,
        edges: document.edges.map((edge) =>
          edge.id === id
            ? trimmed
              ? { ...edge, label: trimmed }
              : { id: edge.id, type: edge.type, from: edge.from, to: edge.to }
            : edge,
        ),
      },
    }
  })

/**
 * Runs from an output to an input. Two nodes can share only one edge, whichever
 * way it runs.
 */
export const connect = (
  from: EdgeEnd,
  to: EdgeEnd,
): Operation<NodeNotFound | ConnectionRejected> =>
  Effect.fnUntraced(function* (state) {
    const { document } = state
    yield* findNode(document, from.nodeId)
    yield* findNode(document, to.nodeId)
    if (from.nodeId === to.nodeId) {
      return yield* new ConnectionRejected({ reason: 'same-node' })
    }
    const isConnected = document.edges.some(
      (edge) =>
        (edge.from.nodeId === from.nodeId && edge.to.nodeId === to.nodeId) ||
        (edge.from.nodeId === to.nodeId && edge.to.nodeId === from.nodeId),
    )
    if (isConnected) {
      return yield* new ConnectionRejected({ reason: 'already-connected' })
    }
    const { createId, getDefaults } = yield* GraphEnvironment
    const edge = createEdge(createId(), getDefaults().edgeType, from, to)
    return {
      ...state,
      document: { ...document, edges: [...document.edges, edge] },
    }
  })

/** Changes every edge in the map. */
export const setEdgeType =
  (type: EdgeType): Operation =>
  (state) => {
    const { document } = state
    if (document.edges.every((edge) => edge.type === type)) {
      return Effect.succeed(state)
    }
    const edges = document.edges.map((edge) => ({ ...edge, type }))
    return Effect.succeed({ ...state, document: { ...document, edges } })
  }

/** The two ends of an edge in order, whichever one it was started from. */
export const orderEnds = (start: EdgeEnd, { role }: Port, end: EdgeEnd) =>
  role === 'output' ? { from: start, to: end } : { from: end, to: start }

/**
 * Connects a port to a node. An output goes to the node's input, and an input
 * comes from its output. If it has several, the nearest to `point` is used.
 */
export const connectAt = (
  start: EdgeEnd,
  nodeId: string,
  point: Point,
): Operation<NodeNotFound | PortNotFound | ConnectionRejected> =>
  Effect.fnUntraced(function* (state) {
    const { heightOf } = yield* GraphEnvironment
    const startNode = yield* findNode(state.document, start.nodeId)
    const startPort = yield* findPort(startNode, start.portId)
    const node = yield* findNode(state.document, nodeId)
    const port = nearestPort(
      getNodeRect(node, heightOf),
      getMatchingPorts(getNodeSpec(node.type).ports, startPort),
      point,
    )
    const { from, to } = orderEnds(start, startPort, {
      nodeId,
      portId: port.id,
    })
    return yield* connect(from, to)(state)
  })
