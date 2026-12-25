import { Effect } from 'effect'
import type { Point } from '../../geometry'
import {
  centerOn,
  facingPort,
  findFreePosition,
  getAnchor,
  levelOut,
  placeByPort,
} from '../geometry'
import { getEndAnchor, getNodeRect } from '../layout'
import type {
  EdgeEnd,
  EntityTypeConfig,
  MindMapNode,
  NodeType,
} from '../model'
import { createNode, DEFAULT_NODE_TYPE, getNodeSpec } from '../node-types'
import {
  findNode,
  GraphEnvironment,
  PortNotFound,
  type NodeNotFound,
  type Operation,
} from '../operation'
import { getParentEdge } from '../state'
import { createEdge } from './edges'
import { addNode } from './nodes'

const findPort = (node: MindMapNode, portId: string) => {
  const port = getNodeSpec(node.type).ports.find(({ id }) => id === portId)
  return port
    ? Effect.succeed(port)
    : Effect.fail(new PortNotFound({ nodeId: node.id, portId }))
}

const createTypedNode = Effect.fnUntraced(function* (
  type: NodeType,
  position: Point,
  entityTypes?: readonly EntityTypeConfig[],
) {
  const { createId, getDefaults } = yield* GraphEnvironment
  const { nodeColor } = getDefaults()
  return createNode(createId(), type, position, nodeColor, entityTypes)
})

/** Adds an unconnected node centered on `point`. */
export const addNodeAt = (
  point: Point,
  type: NodeType = DEFAULT_NODE_TYPE,
): Operation =>
  Effect.fnUntraced(function* (state) {
    const { entityTypes } = state.document
    const position = centerOn(getNodeSpec(type, entityTypes).size, point)
    return yield* addNode(
      yield* createTypedNode(type, position, entityTypes),
    )(state)
  })

/**
 * Adds a child of `from`, with the port that faces it at `point`. With
 * `avoidOverlap` it slides from there to the first free spot.
 */
export const addConnectedNode = (
  from: EdgeEnd,
  point: Point,
  {
    avoidOverlap = false,
    type,
  }: { avoidOverlap?: boolean; type?: NodeType } = {},
): Operation<NodeNotFound | PortNotFound> =>
  Effect.fnUntraced(function* (state) {
    const { createId, heightOf, getDefaults } = yield* GraphEnvironment
    const { nodes, entityTypes } = state.document
    const parent = yield* findNode(state.document, from.nodeId)
    const { direction } = yield* findPort(parent, from.portId)

    const nodeType = type ?? parent.type
    const { size, ports } = getNodeSpec(nodeType, entityTypes)
    const port = facingPort(ports, direction)
    let position = placeByPort(size, port, point)
    if (avoidOverlap) {
      position = findFreePosition(
        { ...position, ...size },
        nodes.map((node) => getNodeRect(node, heightOf)),
        direction,
      )
    }
    const node = yield* createTypedNode(nodeType, position, entityTypes)
    const to = { nodeId: node.id, portId: port.id }
    const edge = createEdge(createId(), getDefaults().edgeType, from, to)
    return yield* addNode(node, edge)(state)
  })

/**
 * Adds a child on the given port. Without one, it grows away from the node's
 * own parent, and roots use their first port.
 */
export const addChild = (
  parentId: string,
  portId?: string,
  type?: NodeType,
): Operation<NodeNotFound | PortNotFound> =>
  Effect.fnUntraced(function* (state) {
    const { heightOf } = yield* GraphEnvironment
    const parent = yield* findNode(state.document, parentId)
    const { ports } = getNodeSpec(parent.type)
    let port = ports[0]
    if (portId !== undefined) {
      port = yield* findPort(parent, portId)
    } else {
      const inboundId = getParentEdge(state.document, parentId)?.to.portId
      const inbound = ports.find(({ id }) => id === inboundId)
      if (inbound) port = facingPort(ports, inbound.direction)
    }
    const anchor = getAnchor(getNodeRect(parent, heightOf), port)
    return yield* addConnectedNode(
      { nodeId: parentId, portId: port.id },
      levelOut(anchor),
      { avoidOverlap: true, type },
    )(state)
  })

/** Adds a node under the same parent. The sibling of a root is another root. */
export const addSibling = (
  id: string,
  type?: NodeType,
): Operation<NodeNotFound | PortNotFound> =>
  Effect.fnUntraced(function* (state) {
    const { heightOf } = yield* GraphEnvironment
    const { document } = state
    const node = yield* findNode(document, id)
    const nodeType = type ?? node.type
    const parentEdge = getParentEdge(document, id)
    if (parentEdge) {
      const to = getEndAnchor(document, parentEdge.to, heightOf)
      if (!to) return yield* new PortNotFound(parentEdge.to)
      // Starts on top of this node, then slides to the next free spot.
      return yield* addConnectedNode(parentEdge.from, to.point, {
        avoidOverlap: true,
        type: nodeType,
      })(state)
    }
    const { entityTypes } = document
    const position = findFreePosition(
      { x: node.x, y: node.y, ...getNodeSpec(nodeType, entityTypes).size },
      document.nodes.map((other) => getNodeRect(other, heightOf)),
      { x: 1, y: 0 },
    )
    return yield* addNode(
      yield* createTypedNode(nodeType, position, entityTypes),
    )(state)
  })
