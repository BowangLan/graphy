import { create } from 'zustand'
import type { EntityNodeType, NodeType } from '../../graph/model'

/** Edge density threshold where `'auto'` curtain mode engages `'quiet'`. */
export const AUTO_CURTAIN_EDGE_THRESHOLD = 24

/** Maximum number of Telescope Pull proxies kept at once (FIFO). */
export const MAX_PULLED_PROXIES = 4

export type CurtainMode = 'auto' | 'quiet' | 'stubs' | 'all'
export type ResolvedCurtainMode = 'quiet' | 'stubs' | 'all'
export type EdgeLabelMode = 'auto' | 'always' | 'off'
export type RadarMode = 'auto' | 'open' | 'closed'
export type CommandTab = 'search' | 'capture'

export type ExploreLens =
  | 'hubs'
  | 'shared-writers'
  | 'single-threaded'
  | 'no-incoming'
  | 'no-outgoing'
  | 'isolated'

/** Structural match to rollup hop definitions in `src/graph/queries/rollup.ts`. */
export type ExploreRollupHop = {
  direction: 'in' | 'out' | 'any'
  verb?: string
  targetType?: EntityNodeType
}

/** Structural match to rollup specs in `src/graph/queries/rollup.ts`. */
export type ExploreRollupSpec = {
  id: string
  label: string
  hops: ExploreRollupHop[]
  propertyKey?: string
  aggregation: 'count' | 'sum' | 'avg' | 'min' | 'max'
}

export type SheetExploreMode = {
  kind: 'sheet'
  entityType: EntityNodeType
  sortKey: string | null
  sortDir: 'asc' | 'desc'
  groupBy: string | null
  alignNeighbors: boolean
  filterQuery: string
  compactMatches: boolean
  rollups: ExploreRollupSpec[]
  visibleKeys: string[] | null
}

export type AxisExploreMode = {
  kind: 'axis'
  entityType: EntityNodeType
  propertyKey: string
  isTimeline: boolean
}

export type GravityExploreMode = {
  kind: 'gravity'
  query: string
  hopDepth: 0 | 1 | 2 | 3
  direction: 'in' | 'out' | 'both'
  pinnedIds: ReadonlySet<string>
  excludedIds: ReadonlySet<string>
}

export type CompareExploreMode = {
  kind: 'compare'
  nodeIds: readonly string[]
  depth: 1 | 2
  hideUnrelated: boolean
}

export type PivotExploreMode = {
  kind: 'pivot'
  mode: 'card-grid' | 'relation-matrix'
  entityType?: EntityNodeType
  colKey?: string
  rowKey?: string
  rowType?: EntityNodeType
  colType?: EntityNodeType
  maxHops?: 1 | 2
}

export type RibbonExploreMode = {
  kind: 'ribbon'
  seedIds: readonly string[]
  mode: 'paths' | 'trace'
  direction: 'upstream' | 'downstream' | 'both'
  maxHops: number
  directed: boolean
  activePathIndex: number
  showAllPaths: boolean
  extraNodeIds: ReadonlySet<string>
  isUnrolled: boolean
}

export type CorralExploreMode = {
  kind: 'corral'
  tab: 'missing' | 'broken' | 'single-threaded'
}

export type ExploreMode =
  | SheetExploreMode
  | AxisExploreMode
  | GravityExploreMode
  | CompareExploreMode
  | PivotExploreMode
  | RibbonExploreMode
  | CorralExploreMode
  | null

export type SummonState = {
  sourceId: string
  portId: string
  direction: 'out' | 'in'
  query: string
  verb: string
  selectedIndex: number
}

export type OpenSummonInput = Omit<
  SummonState,
  'query' | 'verb' | 'selectedIndex'
> &
  Partial<Pick<SummonState, 'query' | 'verb' | 'selectedIndex'>>

export type HoveredProvenance = {
  pathNodeIds: ReadonlySet<string>
  pathEdgeIds: ReadonlySet<string>
  badges: ReadonlyMap<string, string>
}

export type ExploreState = {
  curtainMode: CurtainMode
  edgeLabelMode: EdgeLabelMode
  semanticEdgeStyles: boolean
  /** Part-the-Waters Focus Card. */
  unfoldedNodeId: string | null
  /** Centered Dialog escalation for long-form Notes. */
  fullNotesNodeId: string | null
  hiddenTypes: ReadonlySet<NodeType>
  hiddenEdgeLabels: ReadonlySet<string>
  hideUnconnectedByFilter: boolean
  /** Pinned Working Set. */
  workingSetIds: ReadonlySet<string>
  activeLens: ExploreLens | null
  activeMode: ExploreMode
  /** Telescope Pull proxies, capped at 4, FIFO. */
  pulledProxyIds: readonly string[]
  summon: SummonState | null
  hoveredProvenance: HoveredProvenance | null
  radarMode: RadarMode
  commandOpen: boolean
  commandTab: CommandTab
  hygieneOpen: boolean
}

export type ExploreActions = {
  setCurtainMode: (mode: CurtainMode) => void
  setEdgeLabelMode: (mode: EdgeLabelMode) => void
  setSemanticEdgeStyles: (enabled: boolean) => void
  toggleUnfoldedNode: (nodeId: string) => void
  setUnfoldedNode: (nodeId: string | null) => void
  setFullNotesNode: (nodeId: string | null) => void
  toggleHiddenType: (type: NodeType) => void
  showAllTypes: () => void
  toggleHiddenEdgeLabel: (label: string) => void
  onlyEdgeLabel: (label: string, allLabels: readonly string[]) => void
  showAllEdgeLabels: () => void
  setHideUnconnectedByFilter: (hide: boolean) => void
  togglePinNodes: (nodeIds: readonly string[]) => void
  clearWorkingSet: () => void
  setActiveLens: (lens: ExploreLens | null) => void
  setActiveMode: (
    mode: ExploreMode | ((prev: ExploreMode) => ExploreMode),
  ) => void
  clearActiveMode: () => void
  pullProxy: (nodeId: string) => void
  dismissProxy: (nodeId: string) => void
  clearProxies: () => void
  openSummon: (input: OpenSummonInput) => void
  updateSummon: (patch: Partial<SummonState>) => void
  closeSummon: () => void
  setHoveredProvenance: (provenance: HoveredProvenance | null) => void
  setRadarMode: (mode: RadarMode) => void
  openCommand: (tab?: CommandTab) => void
  closeCommand: () => void
  setHygieneOpen: (open: boolean) => void
  resetExplore: () => void
}

export type ExploreStore = ExploreState & ExploreActions

export function resolveCurtainMode(
  mode: CurtainMode,
  edgeCount: number,
): ResolvedCurtainMode {
  if (mode !== 'auto') return mode
  return edgeCount >= AUTO_CURTAIN_EDGE_THRESHOLD ? 'quiet' : 'all'
}

export function createInitialExploreState(): ExploreState {
  return {
    curtainMode: 'auto',
    edgeLabelMode: 'auto',
    semanticEdgeStyles: true,
    unfoldedNodeId: null,
    fullNotesNodeId: null,
    hiddenTypes: new Set<NodeType>(),
    hiddenEdgeLabels: new Set<string>(),
    hideUnconnectedByFilter: false,
    workingSetIds: new Set<string>(),
    activeLens: null,
    activeMode: null,
    pulledProxyIds: [],
    summon: null,
    hoveredProvenance: null,
    radarMode: 'auto',
    commandOpen: false,
    commandTab: 'search',
    hygieneOpen: false,
  }
}

/**
 * Ephemeral canvas-first exploration state. Never persisted to MindMapDocument;
 * call `resetExplore()` when loading a new preset or clearing the workspace.
 */
export const useExploreStore = create<ExploreStore>()((set) => ({
  ...createInitialExploreState(),

  setCurtainMode: (curtainMode) => set({ curtainMode }),

  setEdgeLabelMode: (edgeLabelMode) => set({ edgeLabelMode }),

  setSemanticEdgeStyles: (semanticEdgeStyles) => set({ semanticEdgeStyles }),

  toggleUnfoldedNode: (nodeId) =>
    set((state) => ({
      unfoldedNodeId: state.unfoldedNodeId === nodeId ? null : nodeId,
    })),

  setUnfoldedNode: (unfoldedNodeId) => set({ unfoldedNodeId }),

  setFullNotesNode: (fullNotesNodeId) => set({ fullNotesNodeId }),

  toggleHiddenType: (type) =>
    set((state) => {
      const next = new Set(state.hiddenTypes)
      if (next.has(type)) next.delete(type)
      else next.add(type)
      return { hiddenTypes: next }
    }),

  showAllTypes: () => set({ hiddenTypes: new Set<NodeType>() }),

  toggleHiddenEdgeLabel: (label) =>
    set((state) => {
      const next = new Set(state.hiddenEdgeLabels)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return { hiddenEdgeLabels: next }
    }),

  onlyEdgeLabel: (label, allLabels) =>
    set({
      hiddenEdgeLabels: new Set(allLabels.filter((entry) => entry !== label)),
    }),

  showAllEdgeLabels: () => set({ hiddenEdgeLabels: new Set<string>() }),

  setHideUnconnectedByFilter: (hideUnconnectedByFilter) =>
    set({ hideUnconnectedByFilter }),

  togglePinNodes: (nodeIds) =>
    set((state) => {
      if (nodeIds.length === 0) return state
      const next = new Set(state.workingSetIds)
      const allPinned = nodeIds.every((id) => next.has(id))
      if (allPinned) {
        for (const id of nodeIds) next.delete(id)
      } else {
        for (const id of nodeIds) next.add(id)
      }
      return { workingSetIds: next }
    }),

  clearWorkingSet: () => set({ workingSetIds: new Set<string>() }),

  setActiveLens: (activeLens) => set({ activeLens }),

  setActiveMode: (mode) =>
    set((state) => ({
      activeMode: typeof mode === 'function' ? mode(state.activeMode) : mode,
    })),

  clearActiveMode: () => set({ activeMode: null }),

  pullProxy: (nodeId) =>
    set((state) => {
      const without = state.pulledProxyIds.filter((id) => id !== nodeId)
      const next = [...without, nodeId].slice(-MAX_PULLED_PROXIES)
      return { pulledProxyIds: next }
    }),

  dismissProxy: (nodeId) =>
    set((state) => ({
      pulledProxyIds: state.pulledProxyIds.filter((id) => id !== nodeId),
    })),

  clearProxies: () => set({ pulledProxyIds: [] }),

  openSummon: (input) =>
    set({
      summon: {
        sourceId: input.sourceId,
        portId: input.portId,
        direction: input.direction,
        query: input.query ?? '',
        verb: input.verb ?? '',
        selectedIndex: input.selectedIndex ?? 0,
      },
    }),

  updateSummon: (patch) =>
    set((state) =>
      state.summon ? { summon: { ...state.summon, ...patch } } : state,
    ),

  closeSummon: () => set({ summon: null }),

  setHoveredProvenance: (hoveredProvenance) => set({ hoveredProvenance }),

  setRadarMode: (radarMode) => set({ radarMode }),

  openCommand: (tab) =>
    set((state) => ({
      commandOpen: true,
      commandTab: tab ?? state.commandTab,
    })),

  closeCommand: () => set({ commandOpen: false }),

  setHygieneOpen: (hygieneOpen) => set({ hygieneOpen }),

  resetExplore: () => set(createInitialExploreState()),
}))
