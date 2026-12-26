import { Effect } from 'effect'
import { isDerivedKey } from '../derived-attributes'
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
import {
  isEntityNode,
  type EdgeEnd,
  type EntityNode,
  type EntityNodeType,
  type EntityProperty,
  type EntityTypeConfig,
  type MindMapEdge,
  type MindMapNode,
  type NodeType,
} from '../model'
import {
  createNode,
  DEFAULT_NODE_TYPE,
  getMatchingPorts,
  getNodeSpec,
} from '../node-types'
import {
  findNode,
  findPort,
  GraphEnvironment,
  PortNotFound,
  type NodeNotFound,
  type Operation,
} from '../operation'
import { getParentEdge, moveSelection, selectionOf } from '../state'
import { createEdge, orderEnds } from './edges'
import { addNode } from './nodes'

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
 * Adds a node connected to `start`, with its port at `point`. From an output
 * it's a child, and from an input a parent. With `avoidOverlap` it slides from
 * there to the first free spot.
 */
export const addConnectedNode = (
  start: EdgeEnd,
  point: Point,
  {
    avoidOverlap = false,
    type,
  }: { avoidOverlap?: boolean; type?: NodeType } = {},
): Operation<NodeNotFound | PortNotFound> =>
  Effect.fnUntraced(function* (state) {
    const { createId, heightOf, getDefaults } = yield* GraphEnvironment
    const { nodes, entityTypes } = state.document
    const startNode = yield* findNode(state.document, start.nodeId)
    const startPort = yield* findPort(startNode, start.portId)
    const { direction } = startPort

    const nodeType = type ?? startNode.type
    const { size, ports } = getNodeSpec(nodeType, entityTypes)
    const port = facingPort(getMatchingPorts(ports, startPort), direction)
    let position = placeByPort(size, port, point)
    if (avoidOverlap) {
      position = findFreePosition(
        { ...position, ...size },
        nodes.map((node) => getNodeRect(node, heightOf)),
        direction,
      )
    }
    const node = yield* createTypedNode(nodeType, position, entityTypes)
    const { from, to } = orderEnds(start, startPort, {
      nodeId: node.id,
      portId: port.id,
    })
    const edge = createEdge(createId(), getDefaults().edgeType, from, to)
    return yield* addNode(node, edge)(state)
  })

/** Adds a node one level out from a port: a child, or a parent from an input. */
export const addAtPort = (
  nodeId: string,
  portId: string,
  type?: NodeType,
): Operation<NodeNotFound | PortNotFound> =>
  Effect.fnUntraced(function* (state) {
    const { heightOf } = yield* GraphEnvironment
    const node = yield* findNode(state.document, nodeId)
    const port = yield* findPort(node, portId)
    const anchor = getAnchor(getNodeRect(node, heightOf), port)
    return yield* addConnectedNode({ nodeId, portId }, levelOut(anchor), {
      avoidOverlap: true,
      type,
    })(state)
  })

/** Adds a child from the node's first output. */
export const addChild = (
  parentId: string,
  type?: NodeType,
): Operation<NodeNotFound | PortNotFound> =>
  Effect.fnUntraced(function* (state) {
    const parent = yield* findNode(state.document, parentId)
    const output = getNodeSpec(parent.type).ports.find(
      ({ role }) => role === 'output',
    )!
    return yield* addAtPort(parentId, output.id, type)(state)
  })

/** Adds a parent from the node's first input. */
export const addParent = (
  childId: string,
  type?: NodeType,
): Operation<NodeNotFound | PortNotFound> =>
  Effect.fnUntraced(function* (state) {
    const child = yield* findNode(state.document, childId)
    const input = getNodeSpec(child.type).ports.find(
      ({ role }) => role === 'input',
    )
    if (!input) {
      return yield* new PortNotFound({ nodeId: childId, portId: 'input' })
    }
    return yield* addAtPort(childId, input.id, type)(state)
  })

const DUPLICATE_OFFSET = 40

/**
 * Clones one or more nodes (and any internal edges between them), placing a
 * single clone in the next free spot or offsetting multi-node clones together.
 */
export const duplicateNodes = (
  ids: readonly string[],
  offset: Point = { x: DUPLICATE_OFFSET, y: DUPLICATE_OFFSET },
): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    if (ids.length === 0) return state
    const { createId, heightOf } = yield* GraphEnvironment
    const { document } = state
    const seen = new Set<string>()
    const originals: MindMapNode[] = []
    for (const id of ids) {
      if (seen.has(id)) continue
      seen.add(id)
      originals.push(yield* findNode(document, id))
    }

    const existingRects = document.nodes.map((node) =>
      getNodeRect(node, heightOf),
    )
    const idMap = new Map<string, string>()
    const clones: MindMapNode[] = []

    for (const node of originals) {
      const nextId = createId()
      idMap.set(node.id, nextId)
      const rect = getNodeRect(node, heightOf)
      const position =
        originals.length === 1
          ? findFreePosition(
              { x: node.x, y: node.y, width: rect.width, height: rect.height },
              existingRects,
              { x: 1, y: 0 },
            )
          : { x: node.x + offset.x, y: node.y + offset.y }

      if (isEntityNode(node)) {
        const properties = node.data.properties
          .filter(
            (prop) =>
              !prop.derivedValues &&
              !isDerivedKey(document, node.type, prop.key),
          )
          .map((prop) => ({ key: prop.key, value: prop.value }))
        const data =
          node.data.notes !== undefined
            ? { label: node.data.label, properties, notes: node.data.notes }
            : { label: node.data.label, properties }
        clones.push({
          ...node,
          id: nextId,
          x: position.x,
          y: position.y,
          appearance: { ...node.appearance },
          data,
        })
      } else {
        clones.push({
          ...node,
          id: nextId,
          x: position.x,
          y: position.y,
          appearance: { ...node.appearance },
          data: { text: node.data.text },
        })
      }
    }

    const clonedEdges: MindMapEdge[] = []
    for (const edge of document.edges) {
      const nextFrom = idMap.get(edge.from.nodeId)
      const nextTo = idMap.get(edge.to.nodeId)
      if (!nextFrom || !nextTo) continue
      clonedEdges.push(
        createEdge(
          createId(),
          edge.type,
          { nodeId: nextFrom, portId: edge.from.portId },
          { nodeId: nextTo, portId: edge.to.portId },
          edge.label,
        ),
      )
    }

    return {
      document: {
        ...document,
        nodes: [...document.nodes, ...clones],
        edges:
          clonedEdges.length > 0
            ? [...document.edges, ...clonedEdges]
            : document.edges,
      },
      selection: selectionOf(clones.map((clone) => clone.id)),
      editing: null,
    }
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

/**
 * Creates a new entity node with label/properties and connects it to `sourceId`
 * in the requested direction (`'out'`: source -> new, `'in'`: new -> source)
 * with an optional relationship label.
 */
export const createEntityAndConnect = (
  sourceId: string,
  direction: 'out' | 'in',
  options: {
    type: EntityNodeType
    label: string
    properties?: EntityProperty[]
    edgeLabel?: string
    position?: Point
  },
): Operation<NodeNotFound | PortNotFound> =>
  Effect.fnUntraced(function* (state) {
    const { createId, heightOf, getDefaults } = yield* GraphEnvironment
    const { nodes, entityTypes } = state.document
    const sourceNode = yield* findNode(state.document, sourceId)
    const requiredRole = direction === 'out' ? 'output' : 'input'
    const sourcePort = getNodeSpec(sourceNode.type).ports.find(
      ({ role }) => role === requiredRole,
    )
    if (!sourcePort) {
      return yield* new PortNotFound({
        nodeId: sourceId,
        portId: requiredRole,
      })
    }

    const targetSpec = getNodeSpec(options.type, entityTypes)
    const targetPort = facingPort(
      getMatchingPorts(targetSpec.ports, sourcePort),
      sourcePort.direction,
    )

    let position = options.position
    if (!position) {
      const anchor = getAnchor(getNodeRect(sourceNode, heightOf), sourcePort)
      const rawPos = placeByPort(targetSpec.size, targetPort, levelOut(anchor))
      position = findFreePosition(
        { ...rawPos, ...targetSpec.size },
        nodes.map((node) => getNodeRect(node, heightOf)),
        sourcePort.direction,
      )
    }

    const baseNode = (yield* createTypedNode(
      options.type,
      position,
      entityTypes,
    )) as EntityNode
    const node: EntityNode = {
      ...baseNode,
      data: {
        label: options.label,
        properties: options.properties
          ? options.properties
              .filter(
                (p) =>
                  !p.derivedValues &&
                  !isDerivedKey(state.document, options.type, p.key),
              )
              .map((prop) => ({ ...prop }))
          : [],
      },
    }

    const { from, to } = orderEnds(
      { nodeId: sourceId, portId: sourcePort.id },
      sourcePort,
      { nodeId: node.id, portId: targetPort.id },
    )
    const edge = createEdge(
      createId(),
      getDefaults().edgeType,
      from,
      to,
      options.edgeLabel?.trim() || undefined,
    )

    return {
      document: {
        ...state.document,
        nodes: [...state.document.nodes, node],
        edges: [...state.document.edges, edge],
      },
      selection: moveSelection(state.selection, node.id),
      editing: options.label.trim()
        ? null
        : { id: node.id, original: node.data },
    }
  })
