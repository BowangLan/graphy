import { Context, Effect } from 'effect'
import { createContext, use } from 'react'
import { createStore, useStore, type StoreApi } from 'zustand'
import { createDerivedProjection } from '../../graph/derived-attributes'
import type { HeightOf } from '../../graph/layout'
import type { EntityTypeConfig, MindMapDocument } from '../../graph/model'
import {
  GraphEnvironment,
  type GraphDefaults,
  type GraphError,
  type Operation,
} from '../../graph/operation'
import { createGraphState, type GraphState } from '../../graph/state'

export type MindMapStore = {
  /** Query and rendering view, including read-only derived properties. */
  graph: GraphState
  sourceDocument: MindMapDocument
  /**
   * Applies an operation and returns whether anything changed. One that fails
   * leaves the graph alone and logs why at debug level. Never changes identity.
   */
  run: <E extends GraphError>(operation: Operation<E>) => boolean
}

export function createMindMapStore(
  document: MindMapDocument,
  heightOf: HeightOf,
  getDefaults: () => GraphDefaults,
) {
  const environment = Context.make(GraphEnvironment, {
    createId: () => crypto.randomUUID(),
    heightOf,
    getDefaults,
  })
  const project = createDerivedProjection()
  return createStore<MindMapStore>()((set, get) => ({
    sourceDocument: document,
    graph: createGraphState(project(document)),
    run: (operation) => {
      const { graph: view, sourceDocument } = get()
      const graph = { ...view, document: sourceDocument }
      const next = Effect.runSyncWith(environment)(
        operation(graph).pipe(
          Effect.tapError((error) => Effect.logDebug(error)),
          Effect.orElseSucceed(() => graph),
        ),
      )
      if (next === graph) return false
      set({
        sourceDocument: next.document,
        graph: { ...next, document: project(next.document) },
      })
      return true
    },
  }))
}

/** Each map on screen has its own store. */
export const MindMapStoreContext = createContext<StoreApi<MindMapStore> | null>(
  null,
)

export function useMindMapStore() {
  const store = use(MindMapStoreContext)
  if (!store) throw new Error('useMindMapStore needs a MindMapStoreContext')
  return store
}

/** Selectors must return a stable value, not a new object or array. */
export function useGraph<T>(selector: (graph: GraphState) => T): T {
  return useStore(useMindMapStore(), ({ graph }) => selector(graph))
}

export function useRun() {
  return useStore(useMindMapStore(), ({ run }) => run)
}

const NO_ENTITY_TYPES: readonly EntityTypeConfig[] = []

export function useEntityTypes(): readonly EntityTypeConfig[] {
  return useGraph(({ document }) => document.entityTypes) ?? NO_ENTITY_TYPES
}
