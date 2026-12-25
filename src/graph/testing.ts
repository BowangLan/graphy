import { Context, Effect } from 'effect'
import type { EntityTypeConfig, MindMapEdge, MindMapNode } from './model'
import { createNode } from './node-types'
import {
  GraphEnvironment,
  type GraphDefaults,
  type GraphError,
  type Operation,
} from './operation'
import { createEdge } from './operations/edges'
import { createGraphState } from './state'

/** A text node whose text is its ID. */
export const testNode = (id: string, x = 0, y = 0): MindMapNode => ({
  ...createNode(id, 'text', { x, y }),
  data: { text: id },
})

/** An edge from the parent's right port to the child's left one: 'a-b'. */
export const testEdge = (parentId: string, childId: string): MindMapEdge =>
  createEdge(
    `${parentId}-${childId}`,
    'curve',
    { nodeId: parentId, portId: 'right' },
    { nodeId: childId, portId: 'left' },
  )

/**
 * A graph to run operations on, with the first node selected. New IDs are
 * 'new-1', 'new-2' and so on. Nodes have their type's height unless given one.
 */
export function makeTestGraph({
  entityTypes,
  nodes = [],
  edges = [],
  heights = {},
  defaults = {},
}: {
  entityTypes?: EntityTypeConfig[]
  nodes?: MindMapNode[]
  edges?: MindMapEdge[]
  heights?: Record<string, number>
  defaults?: Partial<GraphDefaults>
} = {}) {
  let count = 0
  const runSync = Effect.runSyncWith(
    Context.make(GraphEnvironment, {
      createId: () => `new-${++count}`,
      heightOf: (id) => heights[id],
      getDefaults: () => ({ nodeColor: null, edgeType: 'curve', ...defaults }),
    }),
  )
  let state = createGraphState({
    ...(entityTypes ? { entityTypes } : {}),
    nodes,
    edges,
  })

  return {
    get state() {
      return state
    },
    /** Applies operations in order. Throws if one fails. */
    run: (...operations: Operation<GraphError>[]) => {
      for (const operation of operations) state = runSync(operation(state))
      return state
    },
    /** Runs an operation that should fail, and returns its error. */
    fail: (operation: Operation<GraphError>) =>
      runSync(Effect.flip(operation(state))),
    node: (id: string) => {
      const node = state.document.nodes.find((candidate) => candidate.id === id)
      if (!node) throw new Error(`No node '${id}'`)
      return node
    },
  }
}
