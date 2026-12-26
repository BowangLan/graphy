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
  PortNotFound,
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

/**
 * Runs from an output to an input. Two nodes can share only one edge, whichever
 * way it runs.
 */
export const connect = (
  from: EdgeEnd,
  to: EdgeEnd,
  label?: string,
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
    const trimmed = label?.trim() || undefined
    const edge = createEdge(
      createId(),
      getDefaults().edgeType,
      from,
      to,
      trimmed,
    )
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
  label?: string,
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
    return yield* connect(from, to, label)(state)
  })

/** Connects two nodes using their default output -> input ports. */
export const connectNodes = (
  fromNodeId: string,
  toNodeId: string,
  label?: string,
): Operation<NodeNotFound | PortNotFound | ConnectionRejected> =>
  Effect.fnUntraced(function* (state) {
    const fromNode = yield* findNode(state.document, fromNodeId)
    const toNode = yield* findNode(state.document, toNodeId)
    const outPort = getNodeSpec(fromNode.type).ports.find(
      ({ role }) => role === 'output',
    )
    if (!outPort) {
      return yield* new PortNotFound({ nodeId: fromNodeId, portId: 'output' })
    }
    const inPort = getNodeSpec(toNode.type).ports.find(
      ({ role }) => role === 'input',
    )
    if (!inPort) {
      return yield* new PortNotFound({ nodeId: toNodeId, portId: 'input' })
    }
    return yield* connect(
      { nodeId: fromNodeId, portId: outPort.id },
      { nodeId: toNodeId, portId: inPort.id },
      label,
    )(state)
  })

/** Reverses an edge's direction while keeping output -> input port roles valid. */
export const reverseEdge = (
  edgeId: string,
): Operation<EdgeNotFound | NodeNotFound | PortNotFound> =>
  Effect.fnUntraced(function* (state) {
    const { document } = state
    const existing = document.edges.find((edge) => edge.id === edgeId)
    if (!existing) {
      return yield* new EdgeNotFound({ id: edgeId })
    }
    const newFromNode = yield* findNode(document, existing.to.nodeId)
    const newToNode = yield* findNode(document, existing.from.nodeId)
    const outPort = getNodeSpec(newFromNode.type).ports.find(
      ({ role }) => role === 'output',
    )
    if (!outPort) {
      return yield* new PortNotFound({
        nodeId: newFromNode.id,
        portId: 'output',
      })
    }
    const inPort = getNodeSpec(newToNode.type).ports.find(
      ({ role }) => role === 'input',
    )
    if (!inPort) {
      return yield* new PortNotFound({
        nodeId: newToNode.id,
        portId: 'input',
      })
    }
    return {
      ...state,
      document: {
        ...document,
        edges: document.edges.map((edge) =>
          edge.id === edgeId
            ? {
                ...edge,
                from: { nodeId: newFromNode.id, portId: outPort.id },
                to: { nodeId: newToNode.id, portId: inPort.id },
              }
            : edge,
        ),
      },
    }
  })

/** Deletes a single edge by ID, clearing edge selection if it was selected. */
export const deleteEdge = (edgeId: string): Operation<EdgeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const { document, selection } = state
    if (!document.edges.some((edge) => edge.id === edgeId)) {
      return yield* new EdgeNotFound({ id: edgeId })
    }
    return {
      ...state,
      document: {
        ...document,
        edges: document.edges.filter((edge) => edge.id !== edgeId),
      },
      selection:
        selection?.kind === 'edge' && selection.id === edgeId
          ? null
          : selection,
    }
  })

/** Removes every edge touching any node in `ids`, leaving the nodes intact. */
export const disconnectNodes =
  (ids: readonly string[]): Operation =>
  (state) => {
    const targetIds = new Set(ids)
    if (targetIds.size === 0) return Effect.succeed(state)
    const { document, selection } = state
    const nextEdges = document.edges.filter(
      (edge) =>
        !targetIds.has(edge.from.nodeId) && !targetIds.has(edge.to.nodeId),
    )
    if (nextEdges.length === document.edges.length) {
      return Effect.succeed(state)
    }
    const clearEdgeSelection =
      selection?.kind === 'edge' &&
      !nextEdges.some((edge) => edge.id === selection.id)
    return Effect.succeed({
      ...state,
      document: { ...document, edges: nextEdges },
      selection: clearEdgeSelection ? null : selection,
    })
  }
