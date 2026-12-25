import { Effect } from 'effect'
import type { Point } from '../../geometry'
import { nearestPort } from '../geometry'
import { getNodeRect } from '../layout'
import type { EdgeEnd, EdgeType, MindMapEdge } from '../model'
import { getNodeSpec } from '../node-types'
import {
  ConnectionRejected,
  EdgeNotFound,
  findNode,
  GraphEnvironment,
  type NodeNotFound,
  type Operation,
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

/** Two nodes can share only one edge, whichever way it runs. */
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

/** Connects to whichever of the node's ports is nearest to `point`. */
export const connectAt = (
  from: EdgeEnd,
  nodeId: string,
  point: Point,
): Operation<NodeNotFound | ConnectionRejected> =>
  Effect.fnUntraced(function* (state) {
    const { heightOf } = yield* GraphEnvironment
    const node = yield* findNode(state.document, nodeId)
    const { ports } = getNodeSpec(node.type)
    const port = nearestPort(getNodeRect(node, heightOf), ports, point)
    return yield* connect(from, { nodeId, portId: port.id })(state)
  })
