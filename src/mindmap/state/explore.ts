import { create } from 'zustand'
import type { Camera } from '../../canvas/camera'
import type { LayoutType } from '../../graph/layouts'
import type {
  EntityNodeType,
  EntityTypeConfig,
  MindMapDocument,
  NodeType,
  Selection,
} from '../../graph/model'

/** Edge density threshold where `'auto'` curtain mode engages `'quiet'`. */
export const AUTO_CURTAIN_EDGE_THRESHOLD = 24

/** Maximum number of Telescope Pull proxies kept at once (FIFO). */
export const MAX_PULLED_PROXIES = 4

/** Built-in Graph view ID. Always exists, always pinned, cannot be deleted. */
export const GRAPH_VIEW_ID = 'graph'

export type CurtainMode = 'auto' | 'quiet' | 'stubs' | 'all'
export type ResolvedCurtainMode = 'quiet' | 'stubs' | 'all'
export type EdgeLabelMode = 'auto' | 'always' | 'off'
export type RadarMode = 'auto' | 'open' | 'closed'
export type CommandTab = 'search' | 'capture'

const CURTAIN_CYCLE: readonly CurtainMode[] = ['auto', 'quiet', 'stubs', 'all']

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

/** Transient inspection overlays that sit above the active saved view. */
export type InspectionMode =
  | GravityExploreMode
  | CompareExploreMode
  | RibbonExploreMode
  | CorralExploreMode
  | null

export type ViewKind = 'graph' | 'sheet' | 'board' | 'timeline' | 'matrix'

export type ViewFilterState = {
  hiddenTypes: ReadonlySet<NodeType>
  hiddenEdgeLabels: ReadonlySet<string>
  hideUnconnectedByFilter: boolean
}

export type ViewDisplayState = {
  curtainMode: CurtainMode
  edgeLabelMode: EdgeLabelMode
  semanticEdgeStyles: boolean
}

export type GraphColumn = {
  view?: 'list' | 'table' | 'grid'
  /** Undefined inherits the entity default. Null explicitly disables grouping. */
  groupBy?: string | null | undefined
  sort?: { key: string; dir: 'asc' | 'desc' }
}

export type GraphLayout = LayoutType | 'freeform'

export type GraphViewConfig = {
  kind: 'graph'
  /** Undefined shows columns once a type has a grouping, and is freeform until then. */
  layout?: GraphLayout
  columns?: Partial<Record<EntityNodeType, GraphColumn>>
}

/** Where the Graph view shows a map: `'freeform'` is the user's own arrangement. */
export function resolveGraphLayout(
  { layout, columns }: GraphViewConfig,
  entityTypes: readonly EntityTypeConfig[] | undefined,
): GraphLayout {
  if (layout) return layout
  return columns || entityTypes?.some((t) => t.defaultGroupBy !== undefined)
    ? 'columns'
    : 'freeform'
}

export function updateGraphColumn(
  spec: ViewConfig,
  type: EntityNodeType,
  patch: GraphColumn,
): ViewConfig {
  if (spec.kind !== 'graph') return spec
  return {
    ...spec,
    layout: 'columns',
    columns: { ...spec.columns, [type]: { ...spec.columns?.[type], ...patch } },
  }
}

export type ViewConfig =
  | GraphViewConfig
  | { kind: 'sheet'; config: Omit<SheetExploreMode, 'kind'> }
  | { kind: 'board'; entityType: EntityNodeType; propertyKey: string }
  | { kind: 'timeline'; entityType: EntityNodeType; propertyKey: string }
  | {
      kind: 'matrix'
      mode: 'card-grid' | 'relation-matrix'
      entityType?: EntityNodeType
      colKey?: string
      rowKey?: string
      rowType?: EntityNodeType
      colType?: EntityNodeType
      maxHops?: 1 | 2
    }

export type SavedView = {
  id: string
  name: string
  pinned: boolean
  spec: ViewConfig
  filter: ViewFilterState
  display: ViewDisplayState
}

export type CreateViewInput = {
  name: string
  spec: ViewConfig
  pinned?: boolean
  filter?: Partial<ViewFilterState>
  display?: Partial<ViewDisplayState>
}

export type StageCount = { shown: number; total: number }

export type ArrangePreviewState = {
  layout: LayoutType
  snapshot: {
    camera: Camera | null
    selection: Selection
  }
}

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
  /** Saved views for the current document (saved != pinned). */
  views: readonly SavedView[]
  /** Currently selected saved view ID. */
  activeViewId: string
  /** Transient inspection overlay running above the active saved view. */
  activeInspection: InspectionMode
  /** Whether view filters also restrict Trace/Paths inspection results. */
  applyViewFilterInInspection: boolean
  /** Non-destructive per-session override to reveal filtered-out selected nodes. */
  revealOverrideNodeIds: ReadonlySet<string>
  /** Active reversible arrange preview session, if any. */
  arrangePreview: ArrangePreviewState | null
  /** How many nodes the current layout leaves in, or null when it's all of them. */
  stageCount: StageCount | null
  /** Null = auto collapse/expand; boolean = explicit user override. */
  nodeTypeBarExpanded: boolean | null

  /** Synchronized mirror of the active view's display & filter state. */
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
  /** Synchronized derived mode: `activeInspection ?? viewSpecToExploreMode(activeView.spec)`. */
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
  selectView: (viewId: string) => void
  createView: (input: CreateViewInput) => string
  updateActiveViewSpec: (updater: (spec: ViewConfig) => ViewConfig) => void
  renameView: (viewId: string, name: string) => void
  duplicateView: (viewId: string) => string | null
  setViewPinned: (viewId: string, pinned: boolean) => void
  deleteView: (viewId: string) => void
  openOrSelectSheetView: (entityType: EntityNodeType, label?: string, groupBy?: string | null) => string

  setInspection: (
    mode: InspectionMode | ((prev: InspectionMode) => InspectionMode),
  ) => void
  clearInspection: () => void
  setApplyViewFilterInInspection: (apply: boolean) => void

  setCurtainMode: (mode: CurtainMode) => void
  cycleCurtainMode: () => void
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
  resetActiveViewFilters: () => void
  togglePinNodes: (nodeIds: readonly string[]) => void
  clearWorkingSet: () => void
  setActiveLens: (lens: ExploreLens | null) => void
  setActiveMode: (
    mode: ExploreMode | ((prev: ExploreMode) => ExploreMode),
  ) => void
  clearActiveMode: () => void
  setArrangePreview: (preview: ArrangePreviewState | null) => void
  setStageCount: (count: StageCount | null) => void
  revealNodesAcrossFilter: (nodeIds: readonly string[]) => void
  clearRevealOverrides: () => void
  setNodeTypeBarExpanded: (expanded: boolean | null) => void
  initViewsForPreset: (presetId: string, doc: MindMapDocument) => void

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

let nextViewSequence = 1

function generateViewId(kind: ViewKind): string {
  return `view-${kind}-${nextViewSequence++}`
}

function formatEntityTypeLabel(entityType: EntityNodeType): string {
  const slug = entityType.replace(/^entity:/, '')
  return slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function defaultViewName(spec: ViewConfig): string {
  switch (spec.kind) {
    case 'graph':
      return 'Graph'
    case 'sheet':
      return `${formatEntityTypeLabel(spec.config.entityType)} Table`
    case 'board':
      return `${formatEntityTypeLabel(spec.entityType)} Board`
    case 'timeline':
      return `${formatEntityTypeLabel(spec.entityType)} Timeline`
    case 'matrix':
      if (spec.mode === 'relation-matrix' && spec.rowType && spec.colType) {
        return `${formatEntityTypeLabel(spec.rowType)} × ${formatEntityTypeLabel(spec.colType)}`
      }
      if (spec.entityType) {
        return `${formatEntityTypeLabel(spec.entityType)} Matrix`
      }
      return 'Matrix'
  }
}

export function createDefaultViewFilter(
  overrides?: Partial<ViewFilterState>,
): ViewFilterState {
  return {
    hiddenTypes: new Set<NodeType>(overrides?.hiddenTypes),
    hiddenEdgeLabels: new Set<string>(overrides?.hiddenEdgeLabels),
    hideUnconnectedByFilter: overrides?.hideUnconnectedByFilter ?? false,
  }
}

export function createDefaultViewDisplay(
  overrides?: Partial<ViewDisplayState>,
): ViewDisplayState {
  return {
    curtainMode: overrides?.curtainMode ?? 'auto',
    edgeLabelMode: overrides?.edgeLabelMode ?? 'auto',
    semanticEdgeStyles: overrides?.semanticEdgeStyles ?? true,
  }
}

export function createDefaultSheetConfig(
  entityType: EntityNodeType,
  overrides?: Partial<Omit<SheetExploreMode, 'kind' | 'entityType'>>,
): Omit<SheetExploreMode, 'kind'> {
  return {
    entityType,
    sortKey: overrides?.sortKey ?? null,
    sortDir: overrides?.sortDir ?? 'asc',
    groupBy: overrides?.groupBy ?? null,
    alignNeighbors: overrides?.alignNeighbors ?? false,
    filterQuery: overrides?.filterQuery ?? '',
    compactMatches: overrides?.compactMatches ?? false,
    rollups: overrides?.rollups ? [...overrides.rollups] : [],
    visibleKeys: overrides?.visibleKeys ? [...overrides.visibleKeys] : null,
  }
}

export function createGraphView(): SavedView {
  return {
    id: GRAPH_VIEW_ID,
    name: 'Graph',
    pinned: true,
    spec: { kind: 'graph' },
    filter: createDefaultViewFilter(),
    display: createDefaultViewDisplay(),
  }
}

function cloneViewConfig(spec: ViewConfig): ViewConfig {
  switch (spec.kind) {
    case 'graph':
      return { ...spec }
    case 'sheet':
      return {
        kind: 'sheet',
        config: {
          ...spec.config,
          rollups: spec.config.rollups.map((rollup) => ({
            ...rollup,
            hops: rollup.hops.map((hop) => ({ ...hop })),
          })),
          visibleKeys: spec.config.visibleKeys
            ? [...spec.config.visibleKeys]
            : null,
        },
      }
    case 'board':
      return { ...spec }
    case 'timeline':
      return { ...spec }
    case 'matrix':
      return { ...spec }
  }
}

export function viewSpecToExploreMode(spec: ViewConfig): ExploreMode {
  switch (spec.kind) {
    case 'graph':
      return null
    case 'sheet':
      return { kind: 'sheet', ...spec.config }
    case 'board':
      return {
        kind: 'axis',
        entityType: spec.entityType,
        propertyKey: spec.propertyKey,
        isTimeline: false,
      }
    case 'timeline':
      return {
        kind: 'axis',
        entityType: spec.entityType,
        propertyKey: spec.propertyKey,
        isTimeline: true,
      }
    case 'matrix':
      return {
        kind: 'pivot',
        mode: spec.mode,
        ...(spec.entityType !== undefined
          ? { entityType: spec.entityType }
          : {}),
        ...(spec.colKey !== undefined ? { colKey: spec.colKey } : {}),
        ...(spec.rowKey !== undefined ? { rowKey: spec.rowKey } : {}),
        ...(spec.rowType !== undefined ? { rowType: spec.rowType } : {}),
        ...(spec.colType !== undefined ? { colType: spec.colType } : {}),
        ...(spec.maxHops !== undefined ? { maxHops: spec.maxHops } : {}),
      }
  }
}

export function exploreModeToViewConfig(
  mode: SheetExploreMode | AxisExploreMode | PivotExploreMode,
): ViewConfig {
  switch (mode.kind) {
    case 'sheet': {
      const { kind: _kind, ...config } = mode
      return { kind: 'sheet', config }
    }
    case 'axis':
      return mode.isTimeline
        ? {
            kind: 'timeline',
            entityType: mode.entityType,
            propertyKey: mode.propertyKey,
          }
        : {
            kind: 'board',
            entityType: mode.entityType,
            propertyKey: mode.propertyKey,
          }
    case 'pivot':
      return {
        kind: 'matrix',
        mode: mode.mode,
        ...(mode.entityType !== undefined
          ? { entityType: mode.entityType }
          : {}),
        ...(mode.colKey !== undefined ? { colKey: mode.colKey } : {}),
        ...(mode.rowKey !== undefined ? { rowKey: mode.rowKey } : {}),
        ...(mode.rowType !== undefined ? { rowType: mode.rowType } : {}),
        ...(mode.colType !== undefined ? { colType: mode.colType } : {}),
        ...(mode.maxHops !== undefined ? { maxHops: mode.maxHops } : {}),
      }
  }
}

export function isInspectionMode(
  mode: ExploreMode,
): mode is Exclude<InspectionMode, null> {
  return (
    mode !== null &&
    (mode.kind === 'gravity' ||
      mode.kind === 'compare' ||
      mode.kind === 'ribbon' ||
      mode.kind === 'corral')
  )
}

export function hasActiveViewFilter(filter: ViewFilterState): boolean {
  return (
    filter.hiddenTypes.size > 0 ||
    filter.hiddenEdgeLabels.size > 0 ||
    filter.hideUnconnectedByFilter
  )
}

export function getActiveView(
  state: Pick<ExploreState, 'views' | 'activeViewId'>,
): SavedView {
  return (
    state.views.find((view) => view.id === state.activeViewId) ??
    state.views.find((view) => view.id === GRAPH_VIEW_ID) ??
    state.views[0] ??
    createGraphView()
  )
}

function findMatchingViewForSpec(
  views: readonly SavedView[],
  spec: ViewConfig,
): SavedView | undefined {
  switch (spec.kind) {
    case 'graph':
      return views.find((view) => view.id === GRAPH_VIEW_ID)
    case 'sheet':
      return views.find(
        (view) =>
          view.spec.kind === 'sheet' &&
          view.spec.config.entityType === spec.config.entityType,
      )
    case 'board':
      return views.find(
        (view) =>
          view.spec.kind === 'board' &&
          view.spec.entityType === spec.entityType &&
          view.spec.propertyKey === spec.propertyKey,
      )
    case 'timeline':
      return views.find(
        (view) =>
          view.spec.kind === 'timeline' &&
          view.spec.entityType === spec.entityType &&
          view.spec.propertyKey === spec.propertyKey,
      )
    case 'matrix':
      return views.find(
        (view) =>
          view.spec.kind === 'matrix' &&
          view.spec.mode === spec.mode &&
          view.spec.entityType === spec.entityType &&
          view.spec.colKey === spec.colKey &&
          view.spec.rowKey === spec.rowKey &&
          view.spec.rowType === spec.rowType &&
          view.spec.colType === spec.colType,
      )
  }
}

function syncViewDerivedFields(
  views: readonly SavedView[],
  activeViewId: string,
  activeInspection: InspectionMode,
) {
  const activeView = getActiveView({ views, activeViewId })
  return {
    views,
    activeViewId: activeView.id,
    activeInspection,
    activeMode: activeInspection ?? viewSpecToExploreMode(activeView.spec),
    curtainMode: activeView.display.curtainMode,
    edgeLabelMode: activeView.display.edgeLabelMode,
    semanticEdgeStyles: activeView.display.semanticEdgeStyles,
    hiddenTypes: activeView.filter.hiddenTypes,
    hiddenEdgeLabels: activeView.filter.hiddenEdgeLabels,
    hideUnconnectedByFilter: activeView.filter.hideUnconnectedByFilter,
  }
}

function updateActiveView(
  state: ExploreState,
  updater: (view: SavedView) => SavedView,
) {
  const activeView = getActiveView(state)
  const nextViews = state.views.map((view) =>
    view.id === activeView.id ? updater(view) : view,
  )
  return syncViewDerivedFields(
    nextViews,
    activeView.id,
    state.activeInspection,
  )
}

function hasEntityTypeInDoc(
  doc: MindMapDocument,
  entityType: EntityNodeType,
): boolean {
  return doc.nodes.some((node) => node.type === entityType)
}

function buildStarterViewsForPreset(
  presetId: string,
  doc: MindMapDocument,
): SavedView[] {
  const views: SavedView[] = [createGraphView()]

  if (presetId === 'system-architecture') {
    if (
      hasEntityTypeInDoc(doc, 'entity:service') &&
      hasEntityTypeInDoc(doc, 'entity:database')
    ) {
      views.push({
        id: 'preset-service-database',
        name: 'Service × Database',
        pinned: true,
        spec: {
          kind: 'matrix',
          mode: 'relation-matrix',
          rowType: 'entity:service',
          colType: 'entity:database',
          maxHops: 1,
        },
        filter: createDefaultViewFilter(),
        display: createDefaultViewDisplay(),
      })
    }
  } else if (presetId === 'crm-network') {
    if (hasEntityTypeInDoc(doc, 'entity:deal')) {
      views.push(
        {
          id: 'preset-pipeline-board',
          name: 'Pipeline Board',
          pinned: true,
          spec: {
            kind: 'board',
            entityType: 'entity:deal',
            propertyKey: 'stage',
          },
          filter: createDefaultViewFilter(),
          display: createDefaultViewDisplay(),
        },
        {
          id: 'preset-arr-table',
          name: 'ARR Table',
          pinned: true,
          spec: {
            kind: 'sheet',
            config: createDefaultSheetConfig('entity:deal', {
              sortKey: 'arr',
              sortDir: 'desc',
            }),
          },
          filter: createDefaultViewFilter(),
          display: createDefaultViewDisplay(),
        },
      )
    }
  } else if (presetId === 'knowledge-graph') {
    if (hasEntityTypeInDoc(doc, 'entity:paper')) {
      views.push({
        id: 'preset-paper-timeline',
        name: 'Paper Timeline',
        pinned: true,
        spec: {
          kind: 'timeline',
          entityType: 'entity:paper',
          propertyKey: 'year',
        },
        filter: createDefaultViewFilter(),
        display: createDefaultViewDisplay({ edgeLabelMode: 'off' }),
      })
    }
  }

  return views
}

export function resolveCurtainMode(
  mode: CurtainMode,
  edgeCount: number,
): ResolvedCurtainMode {
  if (mode !== 'auto') return mode
  return edgeCount >= AUTO_CURTAIN_EDGE_THRESHOLD ? 'quiet' : 'all'
}

export function createInitialExploreState(): ExploreState {
  const graphView = createGraphView()
  return {
    ...syncViewDerivedFields([graphView], GRAPH_VIEW_ID, null),
    applyViewFilterInInspection: false,
    revealOverrideNodeIds: new Set<string>(),
    arrangePreview: null,
    stageCount: null,
    nodeTypeBarExpanded: null,
    unfoldedNodeId: null,
    fullNotesNodeId: null,
    workingSetIds: new Set<string>(),
    activeLens: null,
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
 * call `resetExplore()` or `initViewsForPreset()` when loading a new preset or
 * clearing the workspace.
 */
export const useExploreStore = create<ExploreStore>()((set, get) => ({
  ...createInitialExploreState(),

  selectView: (viewId) =>
    set((state) => {
      if (!state.views.some((view) => view.id === viewId)) return state
      return {
        ...syncViewDerivedFields(state.views, viewId, null),
        unfoldedNodeId: null,
        hygieneOpen: false,
        applyViewFilterInInspection: false,
        revealOverrideNodeIds: new Set<string>(),
      }
    }),

  createView: (input) => {
    const id = generateViewId(input.spec.kind)
    const spec = cloneViewConfig(input.spec)
    const newView: SavedView = {
      id,
      name: input.name.trim() || defaultViewName(spec),
      pinned: input.pinned ?? true,
      spec,
      filter: createDefaultViewFilter(input.filter),
      display: createDefaultViewDisplay(input.display),
    }
    set((state) => ({
      ...syncViewDerivedFields([...state.views, newView], id, null),
      unfoldedNodeId: null,
      hygieneOpen: false,
      applyViewFilterInInspection: false,
      revealOverrideNodeIds: new Set<string>(),
    }))
    return id
  },

  updateActiveViewSpec: (updater) =>
    set((state) => {
      const activeView = getActiveView(state)
      const nextSpec = updater(activeView.spec)
      const isNewKind = nextSpec.kind !== activeView.spec.kind
      if (activeView.id === GRAPH_VIEW_ID && isNewKind) return state
      const next = updateActiveView(state, (view) => ({
        ...view,
        spec: nextSpec,
      }))
      if (!isNewKind) return next
      // Like opening another view, so nothing covers the new kind.
      return {
        ...syncViewDerivedFields(next.views, activeView.id, null),
        unfoldedNodeId: null,
        hygieneOpen: false,
        applyViewFilterInInspection: false,
        revealOverrideNodeIds: new Set<string>(),
      }
    }),

  renameView: (viewId, name) =>
    set((state) => {
      const trimmed = name.trim()
      if (!trimmed) return state
      if (!state.views.some((view) => view.id === viewId)) return state
      return {
        views: state.views.map((view) =>
          view.id === viewId ? { ...view, name: trimmed } : view,
        ),
      }
    }),

  duplicateView: (viewId) => {
    const source = get().views.find((view) => view.id === viewId)
    if (!source) return null
    const id = generateViewId(source.spec.kind)
    const copy: SavedView = {
      id,
      name: `${source.name} Copy`,
      pinned: true,
      spec: cloneViewConfig(source.spec),
      filter: createDefaultViewFilter(source.filter),
      display: createDefaultViewDisplay(source.display),
    }
    set((state) => ({
      ...syncViewDerivedFields([...state.views, copy], id, null),
      unfoldedNodeId: null,
      hygieneOpen: false,
      applyViewFilterInInspection: false,
      revealOverrideNodeIds: new Set<string>(),
    }))
    return id
  },

  setViewPinned: (viewId, pinned) =>
    set((state) => {
      if (viewId === GRAPH_VIEW_ID && !pinned) return state
      if (!state.views.some((view) => view.id === viewId)) return state
      const nextViews = state.views.map((view) =>
        view.id === viewId ? { ...view, pinned } : view,
      )
      if (!pinned && state.activeViewId === viewId) {
        return {
          ...syncViewDerivedFields(nextViews, GRAPH_VIEW_ID, null),
          unfoldedNodeId: null,
          hygieneOpen: false,
          applyViewFilterInInspection: false,
          revealOverrideNodeIds: new Set<string>(),
        }
      }
      return { views: nextViews }
    }),

  deleteView: (viewId) =>
    set((state) => {
      if (viewId === GRAPH_VIEW_ID) return state
      if (!state.views.some((view) => view.id === viewId)) return state
      const nextViews = state.views.filter((view) => view.id !== viewId)
      if (state.activeViewId === viewId) {
        return {
          ...syncViewDerivedFields(nextViews, GRAPH_VIEW_ID, null),
          unfoldedNodeId: null,
          hygieneOpen: false,
          applyViewFilterInInspection: false,
          revealOverrideNodeIds: new Set<string>(),
        }
      }
      return { views: nextViews }
    }),

  openOrSelectSheetView: (entityType, label, groupBy) => {
    const existing = get().views.find(
      (view) =>
        view.spec.kind === 'sheet' && view.spec.config.entityType === entityType,
    )
    if (existing) {
      set((state) => {
        const nextViews = existing.pinned
          ? state.views
          : state.views.map((view) =>
              view.id === existing.id ? { ...view, pinned: true } : view,
            )
        return {
          ...syncViewDerivedFields(nextViews, existing.id, null),
          unfoldedNodeId: null,
          hygieneOpen: false,
          applyViewFilterInInspection: false,
          revealOverrideNodeIds: new Set<string>(),
        }
      })
      return existing.id
    }

    const resolvedLabel = label?.trim() || formatEntityTypeLabel(entityType)
    return get().createView({
      name: `${resolvedLabel} Table`,
      pinned: true,
      spec: {
        kind: 'sheet',
        config: createDefaultSheetConfig(entityType, { groupBy: groupBy ?? null }),
      },
    })
  },

  setInspection: (mode) =>
    set((state) => {
      const next =
        typeof mode === 'function' ? mode(state.activeInspection) : mode
      if (next === null) {
        return {
          ...syncViewDerivedFields(state.views, state.activeViewId, null),
          hygieneOpen: false,
          applyViewFilterInInspection: false,
        }
      }
      return syncViewDerivedFields(state.views, state.activeViewId, next)
    }),

  clearInspection: () =>
    set((state) => ({
      ...syncViewDerivedFields(state.views, state.activeViewId, null),
      hygieneOpen: false,
      applyViewFilterInInspection: false,
    })),

  setApplyViewFilterInInspection: (applyViewFilterInInspection) =>
    set({ applyViewFilterInInspection }),

  setCurtainMode: (curtainMode) =>
    set((state) =>
      updateActiveView(state, (view) => ({
        ...view,
        display: { ...view.display, curtainMode },
      })),
    ),

  cycleCurtainMode: () =>
    set((state) =>
      updateActiveView(state, (view) => {
        const currentIndex = CURTAIN_CYCLE.indexOf(view.display.curtainMode)
        const nextCurtain =
          CURTAIN_CYCLE[(currentIndex + 1) % CURTAIN_CYCLE.length]
        return {
          ...view,
          display: { ...view.display, curtainMode: nextCurtain },
        }
      }),
    ),

  setEdgeLabelMode: (edgeLabelMode) =>
    set((state) =>
      updateActiveView(state, (view) => ({
        ...view,
        display: { ...view.display, edgeLabelMode },
      })),
    ),

  setSemanticEdgeStyles: (semanticEdgeStyles) =>
    set((state) =>
      updateActiveView(state, (view) => ({
        ...view,
        display: { ...view.display, semanticEdgeStyles },
      })),
    ),

  toggleUnfoldedNode: (nodeId) =>
    set((state) => ({
      unfoldedNodeId: state.unfoldedNodeId === nodeId ? null : nodeId,
    })),

  setUnfoldedNode: (unfoldedNodeId) => set({ unfoldedNodeId }),

  setFullNotesNode: (fullNotesNodeId) => set({ fullNotesNodeId }),

  toggleHiddenType: (type) =>
    set((state) =>
      updateActiveView(state, (view) => {
        const next = new Set(view.filter.hiddenTypes)
        if (next.has(type)) next.delete(type)
        else next.add(type)
        return {
          ...view,
          filter: { ...view.filter, hiddenTypes: next },
        }
      }),
    ),

  showAllTypes: () =>
    set((state) =>
      updateActiveView(state, (view) => ({
        ...view,
        filter: { ...view.filter, hiddenTypes: new Set<NodeType>() },
      })),
    ),

  toggleHiddenEdgeLabel: (label) =>
    set((state) =>
      updateActiveView(state, (view) => {
        const next = new Set(view.filter.hiddenEdgeLabels)
        if (next.has(label)) next.delete(label)
        else next.add(label)
        return {
          ...view,
          filter: { ...view.filter, hiddenEdgeLabels: next },
        }
      }),
    ),

  onlyEdgeLabel: (label, allLabels) =>
    set((state) =>
      updateActiveView(state, (view) => ({
        ...view,
        filter: {
          ...view.filter,
          hiddenEdgeLabels: new Set(
            allLabels.filter((entry) => entry !== label),
          ),
        },
      })),
    ),

  showAllEdgeLabels: () =>
    set((state) =>
      updateActiveView(state, (view) => ({
        ...view,
        filter: { ...view.filter, hiddenEdgeLabels: new Set<string>() },
      })),
    ),

  setHideUnconnectedByFilter: (hideUnconnectedByFilter) =>
    set((state) =>
      updateActiveView(state, (view) => ({
        ...view,
        filter: { ...view.filter, hideUnconnectedByFilter },
      })),
    ),

  resetActiveViewFilters: () =>
    set((state) =>
      updateActiveView(state, (view) => ({
        ...view,
        filter: createDefaultViewFilter(),
      })),
    ),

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
    set((state) => {
      const next = typeof mode === 'function' ? mode(state.activeMode) : mode

      if (next === null) {
        if (state.activeInspection !== null) {
          return {
            ...syncViewDerivedFields(state.views, state.activeViewId, null),
            hygieneOpen: false,
            applyViewFilterInInspection: false,
          }
        }
        return {
          ...syncViewDerivedFields(state.views, GRAPH_VIEW_ID, null),
          unfoldedNodeId: null,
          hygieneOpen: false,
          applyViewFilterInInspection: false,
          revealOverrideNodeIds: new Set<string>(),
        }
      }

      if (isInspectionMode(next)) {
        return syncViewDerivedFields(state.views, state.activeViewId, next)
      }

      const nextSpec = exploreModeToViewConfig(next)
      const activeView = getActiveView(state)

      if (activeView.spec.kind === nextSpec.kind) {
        const nextViews = state.views.map((view) =>
          view.id === activeView.id ? { ...view, spec: nextSpec } : view,
        )
        return {
          ...syncViewDerivedFields(nextViews, activeView.id, null),
          hygieneOpen: false,
          applyViewFilterInInspection: false,
        }
      }

      const matching = findMatchingViewForSpec(state.views, nextSpec)
      if (matching) {
        const nextViews = state.views.map((view) =>
          view.id === matching.id
            ? { ...view, pinned: true, spec: nextSpec }
            : view,
        )
        return {
          ...syncViewDerivedFields(nextViews, matching.id, null),
          unfoldedNodeId: null,
          hygieneOpen: false,
          applyViewFilterInInspection: false,
          revealOverrideNodeIds: new Set<string>(),
        }
      }

      const id = generateViewId(nextSpec.kind)
      const created: SavedView = {
        id,
        name: defaultViewName(nextSpec),
        pinned: true,
        spec: cloneViewConfig(nextSpec),
        filter: createDefaultViewFilter(),
        display: createDefaultViewDisplay(),
      }
      return {
        ...syncViewDerivedFields([...state.views, created], id, null),
        unfoldedNodeId: null,
        hygieneOpen: false,
        applyViewFilterInInspection: false,
        revealOverrideNodeIds: new Set<string>(),
      }
    }),

  clearActiveMode: () => {
    const state = get()
    if (state.activeInspection !== null) {
      state.clearInspection()
    } else {
      state.selectView(GRAPH_VIEW_ID)
    }
  },

  setArrangePreview: (arrangePreview) => set({ arrangePreview }),

  setStageCount: (stageCount) => set({ stageCount }),

  revealNodesAcrossFilter: (nodeIds) =>
    set((state) => {
      if (nodeIds.length === 0) return state
      const next = new Set(state.revealOverrideNodeIds)
      for (const id of nodeIds) next.add(id)
      return { revealOverrideNodeIds: next }
    }),

  clearRevealOverrides: () =>
    set({ revealOverrideNodeIds: new Set<string>() }),

  setNodeTypeBarExpanded: (nodeTypeBarExpanded) => set({ nodeTypeBarExpanded }),

  initViewsForPreset: (presetId, doc) => {
    const views = buildStarterViewsForPreset(presetId, doc)
    set({
      ...createInitialExploreState(),
      ...syncViewDerivedFields(views, GRAPH_VIEW_ID, null),
    })
  },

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
