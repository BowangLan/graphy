import { Context, Data, Effect } from 'effect'
import type { HeightOf } from './layout'
import type { EdgeType, MindMapDocument, MindMapNode, NodeColor } from './model'
import { getNodeSpec } from './node-types'
import type { GraphState } from './state'

/** How new nodes and edges start out. */
export type GraphDefaults = {
  /** Null leaves new nodes uncolored. */
  nodeColor: NodeColor | null
  edgeType: EdgeType
}

/** What the graph needs from outside. Tests provide their own. */
export class GraphEnvironment extends Context.Service<
  GraphEnvironment,
  {
    /** Returns a new unique ID on each call. */
    readonly createId: () => string
    readonly heightOf: HeightOf
    readonly getDefaults: () => GraphDefaults
  }
>()('graphy/GraphEnvironment') {}

export class NodeNotFound extends Data.TaggedError('NodeNotFound')<{
  id: string
}> {}

export class PortNotFound extends Data.TaggedError('PortNotFound')<{
  nodeId: string
  portId: string
}> {}

export class ConnectionRejected extends Data.TaggedError('ConnectionRejected')<{
  reason: 'same-node' | 'already-connected'
}> {}

export class EdgeNotFound extends Data.TaggedError('EdgeNotFound')<{
  id: string
}> {}

export class EntityTypeNotFound extends Data.TaggedError('EntityTypeNotFound')<{
  type: string
}> {}

export class EntityTypeExists extends Data.TaggedError('EntityTypeExists')<{
  type: string
}> {}

export type GraphError =
  | NodeNotFound
  | PortNotFound
  | ConnectionRejected
  | EdgeNotFound
  | EntityTypeNotFound
  | EntityTypeExists

/**
 * Computes the next state, or fails with the reason the change isn't possible.
 * Returns the same state object when there's nothing to change. Must be
 * synchronous. To build on another operation, call it with the current state:
 * `yield* addNode(node)(state)`.
 */
export type Operation<E extends GraphError = never> = (
  state: GraphState,
) => Effect.Effect<GraphState, E, GraphEnvironment>

export function findNode({ nodes }: MindMapDocument, id: string) {
  const node = nodes.find((candidate) => candidate.id === id)
  return node ? Effect.succeed(node) : Effect.fail(new NodeNotFound({ id }))
}

export function findPort(node: MindMapNode, portId: string) {
  const port = getNodeSpec(node.type).ports.find(({ id }) => id === portId)
  return port
    ? Effect.succeed(port)
    : Effect.fail(new PortNotFound({ nodeId: node.id, portId }))
}

export function updateNodes(
  state: GraphState,
  ids: ReadonlySet<string>,
  update: (node: MindMapNode) => MindMapNode,
): GraphState {
  const { document } = state
  return {
    ...state,
    document: {
      ...document,
      nodes: document.nodes.map((node) =>
        ids.has(node.id) ? update(node) : node,
      ),
    },
  }
}
