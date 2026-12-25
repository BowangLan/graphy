import { Context, Effect } from 'effect'
import { createContext, use } from 'react'
import { createStore, useStore, type StoreApi } from 'zustand'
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
  graph: GraphState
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
  return createStore<MindMapStore>()((set, get) => ({
    graph: createGraphState(document),
    run: (operation) => {
      const { graph } = get()
      const next = Effect.runSyncWith(environment)(
        operation(graph).pipe(
          Effect.tapError((error) => Effect.logDebug(error)),
          Effect.orElseSucceed(() => graph),
        ),
      )
      if (next === graph) return false
      set({ graph: next })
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
