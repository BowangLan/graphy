import type { RollupSpec as ExploreRollupSpec } from '../../graph/queries/rollup'
import { create } from 'zustand'
import type { Camera } from '../../canvas/camera'
import type { Point, Rect } from '../../geometry'
import type { GroupItemStyle, GroupSort, LayoutType, ManualFrame } from '../../graph/layouts'
import type { EntityNodeType, EntityTypeConfig, MindMapDocument, NodeType, Selection } from '../../graph/model'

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
  'hubs' | 'shared-writers' | 'single-threaded' | 'no-incoming' | 'no-outgoing' | 'isolated'

export type { RollupHop as ExploreRollupHop, RollupSpec as ExploreRollupSpec } from '../../graph/queries/rollup'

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
export type InspectionMode = GravityExploreMode | CompareExploreMode | RibbonExploreMode | CorralExploreMode | null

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
  view?: GroupItemStyle
  /** Undefined inherits the view or entity default. Null explicitly disables grouping. */
  groupBy?: string | null | undefined
  sort?: { key: string; dir: 'asc' | 'desc' }
}

export type GraphLayout = LayoutType | 'freeform'

export type GraphGroupingMode =
  | {
      kind: 'property'
      entityType?: EntityNodeType
      propertyKey: string
      isTimeline?: boolean
    }
  | {
      kind: '2d-grid'
      entityType: EntityNodeType
      colKey: string
      rowKey: string
    }

export type GraphViewConfig = {
  kind: 'graph'
  /** Undefined shows columns once a type has a grouping, and is freeform until then. */
  layout?: GraphLayout
  columns?: Partial<Record<EntityNodeType, GraphColumn>>
  /** Optional Property / 2D Grid grouping directly on a Graph view. */
  groupingMode?: GraphGroupingMode
}

export type ViewGroupingState = {
  /** View-wide default item style inside every Group container. */
  defaultItemStyle?: GroupItemStyle
  /** Per-group item style overrides keyed by GroupContainer.id. */
  groupItemStyles?: Partial<Record<string, GroupItemStyle>>
  /** Optional secondary sub-grouping property key inside primary groups. */
  subGroupBy?: string | null
  /** View-wide sort inside groups. */
  sort?: GroupSort | null
  /** Per-group 2D world offsets from dragging Group containers (non-destructive). */
  groupOffsets?: Partial<Record<string, Point>>
  /** Per-group, per-node group-local offsets when a group's itemStyle is `'free'`. */
  freeNodeOffsets?: Partial<Record<string, Partial<Record<string, Point>>>>
  /** Optional manual Freeform Frames. */
  frames?: readonly ManualFrame[]
}

export type GroupSummary = {
  id: string
  label: string
  count: number
  summary?: string
  rect: Rect
  nodeIds: readonly string[]
  entityType?: EntityNodeType
  isDirty: boolean
}

export type WalkAnchor = {
  nodeId: string
  position: Point
  originNodeId: string
}

/** Where the Graph view shows a map: `'freeform'` is the user's own arrangement. */
export function resolveGraphLayout(
  { layout, columns }: GraphViewConfig,
  entityTypes: readonly EntityTypeConfig[] | undefined,
): GraphLayout {
  if (layout) return layout
  return columns || entityTypes?.some((t) => t.defaultGroupBy !== undefined) ? 'columns' : 'freeform'
}

export function resolveGraphColumn(entity: EntityTypeConfig, column?: GraphColumn, grouping?: ViewGroupingState) {
  const inheritedGroupBy =
    grouping?.subGroupBy !== undefined ? grouping.subGroupBy : (entity.defaultGroupBy ?? null)
  return {
    view:
      grouping?.groupItemStyles?.[`type:${entity.type}`] ?? column?.view ?? grouping?.defaultItemStyle ?? 'list',
    groupBy: column?.groupBy === undefined ? inheritedGroupBy : column.groupBy,
    inheritedGroupBy,
    sort: column?.sort,
  }
}

/** Older views can specify a Graph column style twice. Keep the winning style on the column. */
function normalizeColumnStyles(view: SavedView) {
  const { spec, grouping } = view
  if (spec.kind !== 'graph' || !grouping.groupItemStyles) return
  const columns = { ...spec.columns }
  for (const [id, style] of Object.entries(grouping.groupItemStyles)) {
    if (!style || !id.startsWith('type:entity:')) continue
    const type = id.slice('type:'.length) as EntityNodeType
    columns[type] = { ...columns[type], view: style }
    spec.columns = columns
    delete grouping.groupItemStyles[id]
  }
}

function resetColumnStyles(spec: ViewConfig): ViewConfig {
  if (spec.kind !== 'graph' || !spec.columns) return spec
  const columns = { ...spec.columns }
  for (const type of Object.keys(columns) as EntityNodeType[]) {
    const column = columns[type]
    if (!column?.view) continue
    columns[type] = { ...column }
    delete columns[type].view
  }
  return { ...spec, columns }
}

export function updateGraphColumn(spec: ViewConfig, type: EntityNodeType, patch: GraphColumn): ViewConfig {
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
  | (Omit<PivotExploreMode, 'kind'> & { kind: 'matrix' })

export type SavedView = {
  id: string
  name: string
  pinned: boolean
  spec: ViewConfig
  filter: ViewFilterState
  display: ViewDisplayState
  grouping: ViewGroupingState
}

export type CreateViewInput = {
  name: string
  spec: ViewConfig
  pinned?: boolean
  filter?: Partial<ViewFilterState>
  display?: Partial<ViewDisplayState>
  grouping?: Partial<ViewGroupingState>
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

export type OpenSummonInput = Omit<SummonState, 'query' | 'verb' | 'selectedIndex'> &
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
  /** Top-level Group containers emitted by the active layout for the Group Rail. */
  stageGroups: readonly GroupSummary[]
  /** Whether the Left Vertical Group Rail is expanded (toggled via `G`). */
  groupRailOpen: boolean
  /** Currently soloed Group ID (dims non-members to 0.18 opacity). */
  soloGroupId: string | null
  /** Currently active / scroll-spied Group ID in the Group Rail. */
  activeGroupId: string | null
  /** Active walk-in-place satellite focus anchor, if the user clicked a floating satellite. */
  walkAnchor: WalkAnchor | null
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
  openRibbon: (seedIds: readonly string[], direction: RibbonExploreMode['direction'], isUnrolled?: boolean) => void
  stepRibbon: (step: 1 | -1, count: number) => void
  selectView: (viewId: string) => void
  createView: (input: CreateViewInput) => string
  updateActiveViewSpec: (updater: (spec: ViewConfig) => ViewConfig) => void
  renameView: (viewId: string, name: string) => void
  duplicateView: (viewId: string) => string | null
  setViewPinned: (viewId: string, pinned: boolean) => void
  deleteView: (viewId: string) => void
  openOrSelectSheetView: (entityType: EntityNodeType, label?: string, groupBy?: string | null) => string

  setInspection: (mode: InspectionMode | ((prev: InspectionMode) => InspectionMode)) => void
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
  setActiveMode: (mode: ExploreMode | ((prev: ExploreMode) => ExploreMode)) => void
  clearActiveMode: () => void
  setArrangePreview: (preview: ArrangePreviewState | null) => void
  setStageCount: (count: StageCount | null) => void
  setStageGroups: (groups: readonly GroupSummary[]) => void
  toggleGroupRail: () => void
  setGroupRailOpen: (open: boolean) => void
  setSoloGroupId: (groupId: string | null) => void
  setActiveGroupId: (groupId: string | null) => void
  setWalkAnchor: (anchor: WalkAnchor | null) => void
  setDefaultItemStyle: (style: GroupItemStyle) => void
  setGroupItemStyle: (groupId: string, style: GroupItemStyle) => void
  setSubGroupBy: (propertyKey: string | null) => void
  setViewSort: (sort: GroupSort | null) => void
  setGroupOffset: (groupId: string, offset: Point | null) => void
  setFreeNodeOffset: (groupId: string, nodeId: string, offset: Point | null) => void
  tidyGroup: (groupId: string) => void
  tidyView: () => void
  addManualFrame: (label: string, nodeIds: readonly string[]) => void
  removeManualFrame: (frameId: string) => void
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

export function createDefaultViewFilter(overrides?: Partial<ViewFilterState>): ViewFilterState {
  return {
    hiddenTypes: new Set<NodeType>(overrides?.hiddenTypes),
    hiddenEdgeLabels: new Set<string>(overrides?.hiddenEdgeLabels),
    hideUnconnectedByFilter: overrides?.hideUnconnectedByFilter ?? false,
  }
}

function createDefaultViewDisplay(overrides?: Partial<ViewDisplayState>): ViewDisplayState {
  return {
    curtainMode: overrides?.curtainMode ?? 'auto',
    edgeLabelMode: overrides?.edgeLabelMode ?? 'auto',
    semanticEdgeStyles: overrides?.semanticEdgeStyles ?? true,
  }
}

export function hasDirtyGrouping(grouping: ViewGroupingState): boolean {
  const moved = (offsets?: Partial<Record<string, Point>>) =>
    Object.values(offsets ?? {}).some((pt) => pt && (Math.abs(pt.x) > 0.5 || Math.abs(pt.y) > 0.5))
  return moved(grouping.groupOffsets) || Object.values(grouping.freeNodeOffsets ?? {}).some(moved)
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

function makeView(id: string, input: CreateViewInput): SavedView {
  const spec = structuredClone(input.spec)
  const grouping = structuredClone(input.grouping ?? {})
  if (spec.kind === 'sheet') grouping.defaultItemStyle ??= 'table'
  const view = {
    id,
    spec,
    grouping,
    name: input.name.trim() || defaultViewName(spec),
    pinned: input.pinned ?? true,
    filter: createDefaultViewFilter(input.filter),
    display: createDefaultViewDisplay(input.display),
  }
  normalizeColumnStyles(view)
  return view
}

function createGraphView() {
  return makeView(GRAPH_VIEW_ID, { name: 'Graph', spec: { kind: 'graph' } })
}

export function viewSpecToExploreMode(spec: ViewConfig): ExploreMode {
  switch (spec.kind) {
    case 'graph':
      return null
    case 'sheet':
      return { kind: 'sheet', ...spec.config }
    case 'board':
    case 'timeline':
      return { ...spec, kind: 'axis', isTimeline: spec.kind === 'timeline' }
    case 'matrix':
      return { ...spec, kind: 'pivot' }
  }
}

function exploreModeToViewConfig(mode: SheetExploreMode | AxisExploreMode | PivotExploreMode): ViewConfig {
  switch (mode.kind) {
    case 'sheet': {
      const { kind: _kind, ...config } = mode
      return { kind: 'sheet', config }
    }
    case 'axis':
      return {
        kind: mode.isTimeline ? 'timeline' : 'board',
        entityType: mode.entityType,
        propertyKey: mode.propertyKey,
      }
    case 'pivot':
      return { ...mode, kind: 'matrix' }
  }
}

export function isInspectionMode(mode: ExploreMode): mode is Exclude<InspectionMode, null> {
  return (
    mode !== null &&
    (mode.kind === 'gravity' || mode.kind === 'compare' || mode.kind === 'ribbon' || mode.kind === 'corral')
  )
}

export function hasActiveViewFilter(filter: ViewFilterState): boolean {
  return filter.hiddenTypes.size > 0 || filter.hiddenEdgeLabels.size > 0 || filter.hideUnconnectedByFilter
}

export function getActiveView(state: Pick<ExploreState, 'views' | 'activeViewId'>): SavedView {
  return (
    state.views.find((view) => view.id === state.activeViewId) ??
    state.views.find((view) => view.id === GRAPH_VIEW_ID) ??
    state.views[0] ??
    createGraphView()
  )
}

function findMatchingViewForSpec(views: readonly SavedView[], spec: ViewConfig): SavedView | undefined {
  switch (spec.kind) {
    case 'graph':
      return views.find((view) => view.id === GRAPH_VIEW_ID)
    case 'sheet':
      return views.find(
        (view) => view.spec.kind === 'sheet' && view.spec.config.entityType === spec.config.entityType,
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
    ...activeView.display,
    ...activeView.filter,
  }
}

function withoutInspection(views: readonly SavedView[], id: string) {
  return { ...syncViewDerivedFields(views, id, null), hygieneOpen: false, applyViewFilterInInspection: false }
}

function switchView(views: readonly SavedView[], id: string) {
  return {
    ...withoutInspection(views, id),
    unfoldedNodeId: null,
    revealOverrideNodeIds: new Set<string>(),
  }
}

function openView(views: readonly SavedView[], id: string) {
  return { ...switchView(views, id), soloGroupId: null, activeGroupId: null, walkAnchor: null }
}

function toggle<T>(entries: ReadonlySet<T>, value: T) {
  const next = new Set(entries)
  if (!next.delete(value)) next.add(value)
  return next
}

function updateEntry<T>(entries: Partial<Record<string, T>> | undefined, key: string, value?: T) {
  const next = { ...entries }
  if (value === undefined) delete next[key]
  else next[key] = value
  return Object.keys(next).length ? next : undefined
}

function savedOffset(offset: Point | null) {
  if (!offset || (Math.abs(offset.x) < 0.5 && Math.abs(offset.y) < 0.5)) return undefined
  return { x: offset.x, y: offset.y }
}

function updateActiveView(state: ExploreState, updater: (view: SavedView) => SavedView) {
  const activeView = getActiveView(state)
  const nextViews = state.views.map((view) => (view.id === activeView.id ? updater(view) : view))
  return syncViewDerivedFields(nextViews, activeView.id, state.activeInspection)
}

function buildStarterViewsForPreset(presetId: string, doc: MindMapDocument): SavedView[] {
  const views = [createGraphView()]
  const has = (type: EntityNodeType) => doc.nodes.some((node) => node.type === type)

  if (presetId === 'system-architecture' && has('entity:service') && has('entity:database')) {
    views.push(
      makeView('preset-service-database', {
        name: 'Service × Database',
        spec: {
          kind: 'matrix',
          mode: 'relation-matrix',
          rowType: 'entity:service',
          colType: 'entity:database',
          maxHops: 1,
        },
      }),
    )
  }
  if (presetId === 'crm-network' && has('entity:deal')) {
    views.push(
      makeView('preset-pipeline-board', {
        name: 'Pipeline Board',
        spec: { kind: 'board', entityType: 'entity:deal', propertyKey: 'stage' },
      }),
      makeView('preset-arr-table', {
        name: 'ARR Table',
        spec: {
          kind: 'sheet',
          config: createDefaultSheetConfig('entity:deal', { sortKey: 'arr', sortDir: 'desc' }),
        },
      }),
    )
  }
  if (presetId === 'knowledge-graph' && has('entity:paper')) {
    views.push(
      makeView('preset-paper-timeline', {
        name: 'Paper Timeline',
        spec: { kind: 'timeline', entityType: 'entity:paper', propertyKey: 'year' },
        display: { edgeLabelMode: 'off' },
      }),
    )
  }
  return views
}

export function resolveCurtainMode(mode: CurtainMode, edgeCount: number): ResolvedCurtainMode {
  if (mode !== 'auto') return mode
  return edgeCount >= AUTO_CURTAIN_EDGE_THRESHOLD ? 'quiet' : 'all'
}

function createInitialExploreState(): ExploreState {
  const graphView = createGraphView()
  return {
    ...syncViewDerivedFields([graphView], GRAPH_VIEW_ID, null),
    applyViewFilterInInspection: false,
    revealOverrideNodeIds: new Set<string>(),
    arrangePreview: null,
    stageCount: null,
    stageGroups: [],
    groupRailOpen: true,
    soloGroupId: null,
    activeGroupId: null,
    walkAnchor: null,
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
export const useExploreStore = create<ExploreStore>()((set, get) => {
  const editView = (update: (view: SavedView) => SavedView) => set((state) => updateActiveView(state, update))
  const display = (patch: Partial<ViewDisplayState>) =>
    editView((view) => ({ ...view, display: { ...view.display, ...patch } }))
  const filter = (patch: Partial<ViewFilterState>) =>
    editView((view) => ({ ...view, filter: { ...view.filter, ...patch } }))
  const group = (patch: Partial<ViewGroupingState>, sheet?: Partial<Omit<SheetExploreMode, 'kind'>>) =>
    editView((view) => ({
      ...view,
      grouping: { ...view.grouping, ...patch },
      spec:
        sheet && view.spec.kind === 'sheet'
          ? { kind: 'sheet', config: { ...view.spec.config, ...sheet } }
          : view.spec,
    }))
  const grouping = () => getActiveView(get()).grouping

  return {
    ...createInitialExploreState(),

    openRibbon: (seedIds, direction, isUnrolled = false) => {
      const trace = direction !== 'both'
      get().setUnfoldedNode(null)
      get().setInspection({
        kind: 'ribbon',
        seedIds,
        direction,
        isUnrolled,
        mode: trace ? 'trace' : 'paths',
        maxHops: trace ? Infinity : 6,
        directed: trace,
        showAllPaths: trace,
        extraNodeIds: new Set(),
        activePathIndex: 0,
      })
    },
    stepRibbon: (step, count) => {
      const current = get().activeInspection
      if (current?.kind !== 'ribbon' || count <= 1) return
      get().setInspection({ ...current, activePathIndex: (current.activePathIndex + step + count) % count })
    },

    selectView: (viewId) =>
      set((state) => {
        if (!state.views.some((view) => view.id === viewId)) return state
        return openView(state.views, viewId)
      }),

    createView: (input) => {
      const id = generateViewId(input.spec.kind)
      const newView = makeView(id, input)
      set((state) => openView([...state.views, newView], id))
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
          grouping: isNewKind
            ? structuredClone({
                defaultItemStyle:
                  nextSpec.kind === 'sheet'
                    ? 'table'
                    : view.grouping.defaultItemStyle === 'table' && activeView.spec.kind === 'sheet'
                      ? 'list'
                      : view.grouping.defaultItemStyle,
                subGroupBy: nextSpec.kind === 'sheet' ? nextSpec.config.groupBy : view.grouping.subGroupBy,
                sort: view.grouping.sort,
              })
            : view.grouping,
        }))
        if (!isNewKind) return next
        // Like opening another view, so nothing covers the new kind.
        return openView(next.views, activeView.id)
      }),

    renameView: (viewId, name) =>
      set((state) => {
        const trimmed = name.trim()
        if (!trimmed) return state
        if (!state.views.some((view) => view.id === viewId)) return state
        return {
          views: state.views.map((view) => (view.id === viewId ? { ...view, name: trimmed } : view)),
        }
      }),

    duplicateView: (viewId) => {
      const source = get().views.find((view) => view.id === viewId)
      if (!source) return null
      const id = generateViewId(source.spec.kind)
      const copy = { ...structuredClone(source), id, name: source.name + ' Copy', pinned: true }
      set((state) => openView([...state.views, copy], id))
      return id
    },

    setViewPinned: (viewId, pinned) =>
      set((state) => {
        if (viewId === GRAPH_VIEW_ID && !pinned) return state
        if (!state.views.some((view) => view.id === viewId)) return state
        const nextViews = state.views.map((view) => (view.id === viewId ? { ...view, pinned } : view))
        if (!pinned && state.activeViewId === viewId) {
          return switchView(nextViews, GRAPH_VIEW_ID)
        }
        return { views: nextViews }
      }),

    deleteView: (viewId) =>
      set((state) => {
        if (viewId === GRAPH_VIEW_ID) return state
        if (!state.views.some((view) => view.id === viewId)) return state
        const nextViews = state.views.filter((view) => view.id !== viewId)
        if (state.activeViewId === viewId) {
          return switchView(nextViews, GRAPH_VIEW_ID)
        }
        return { views: nextViews }
      }),

    openOrSelectSheetView: (entityType, label, groupBy) => {
      const existing = get().views.find(
        (view) => view.spec.kind === 'sheet' && view.spec.config.entityType === entityType,
      )
      if (existing) {
        set((state) => {
          const nextViews = existing.pinned
            ? state.views
            : state.views.map((view) => (view.id === existing.id ? { ...view, pinned: true } : view))
          return switchView(nextViews, existing.id)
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
        const next = typeof mode === 'function' ? mode(state.activeInspection) : mode
        return next
          ? syncViewDerivedFields(state.views, state.activeViewId, next)
          : withoutInspection(state.views, state.activeViewId)
      }),
    clearInspection: () => get().setInspection(null),

    setApplyViewFilterInInspection: (applyViewFilterInInspection) => set({ applyViewFilterInInspection }),

    setCurtainMode: (curtainMode) => display({ curtainMode }),
    cycleCurtainMode: () => {
      const index = CURTAIN_CYCLE.indexOf(getActiveView(get()).display.curtainMode)
      display({ curtainMode: CURTAIN_CYCLE[(index + 1) % CURTAIN_CYCLE.length] })
    },
    setEdgeLabelMode: (edgeLabelMode) => display({ edgeLabelMode }),
    setSemanticEdgeStyles: (semanticEdgeStyles) => display({ semanticEdgeStyles }),

    toggleUnfoldedNode: (nodeId) =>
      set((state) => ({
        unfoldedNodeId: state.unfoldedNodeId === nodeId ? null : nodeId,
      })),

    setUnfoldedNode: (unfoldedNodeId) => set({ unfoldedNodeId }),

    setFullNotesNode: (fullNotesNodeId) => set({ fullNotesNodeId }),

    toggleHiddenType: (type) => filter({ hiddenTypes: toggle(get().hiddenTypes, type) }),
    showAllTypes: () => filter({ hiddenTypes: new Set() }),
    toggleHiddenEdgeLabel: (label) => filter({ hiddenEdgeLabels: toggle(get().hiddenEdgeLabels, label) }),
    onlyEdgeLabel: (label, allLabels) =>
      filter({ hiddenEdgeLabels: new Set(allLabels.filter((entry) => entry !== label)) }),
    showAllEdgeLabels: () => filter({ hiddenEdgeLabels: new Set() }),
    setHideUnconnectedByFilter: (hideUnconnectedByFilter) => filter({ hideUnconnectedByFilter }),
    resetActiveViewFilters: () => editView((view) => ({ ...view, filter: createDefaultViewFilter() })),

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
          if (state.activeInspection) return withoutInspection(state.views, state.activeViewId)
          return switchView(state.views, GRAPH_VIEW_ID)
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
          return withoutInspection(nextViews, activeView.id)
        }

        const matching = findMatchingViewForSpec(state.views, nextSpec)
        if (matching) {
          const nextViews = state.views.map((view) =>
            view.id === matching.id ? { ...view, pinned: true, spec: nextSpec } : view,
          )
          return switchView(nextViews, matching.id)
        }

        const id = generateViewId(nextSpec.kind)
        const created = makeView(id, { name: defaultViewName(nextSpec), spec: nextSpec })
        return switchView([...state.views, created], id)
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

    setStageGroups: (stageGroups) => set({ stageGroups }),

    toggleGroupRail: () => set((state) => ({ groupRailOpen: !state.groupRailOpen })),

    setGroupRailOpen: (groupRailOpen) => set({ groupRailOpen }),

    setSoloGroupId: (soloGroupId) => set({ soloGroupId }),

    setActiveGroupId: (activeGroupId) => set({ activeGroupId }),

    setWalkAnchor: (walkAnchor) => set({ walkAnchor }),

    setDefaultItemStyle: (style) =>
      set((state) =>
        updateActiveView(state, (view) => ({
          ...view,
          spec: resetColumnStyles(view.spec),
          grouping: {
            ...view.grouping,
            defaultItemStyle: style,
            // Reset per-group overrides when the user picks a view-wide Item Style.
            groupItemStyles: undefined,
          },
        })),
      ),

    setGroupItemStyle: (groupId, style) => {
      if (getActiveView(get()).spec.kind === 'graph' && groupId.startsWith('type:entity:')) {
        const type = groupId.slice('type:'.length) as EntityNodeType
        editView((view) => ({ ...view, spec: updateGraphColumn(view.spec, type, { view: style }) }))
      } else {
        group({ groupItemStyles: { ...grouping().groupItemStyles, [groupId]: style } })
      }
    },

    setSubGroupBy: (subGroupBy) => group({ subGroupBy }, { groupBy: subGroupBy }),
    setViewSort: (sort) => group({ sort }, { sortKey: sort?.key ?? null, sortDir: sort?.dir ?? 'asc' }),

    setGroupOffset: (id, offset) =>
      group({ groupOffsets: updateEntry(grouping().groupOffsets, id, savedOffset(offset)) }),

    setFreeNodeOffset: (id, nodeId, offset) => {
      const { freeNodeOffsets } = grouping()
      const nodes = updateEntry(freeNodeOffsets?.[id], nodeId, savedOffset(offset))
      group({ freeNodeOffsets: updateEntry(freeNodeOffsets, id, nodes) })
    },

    tidyGroup: (id) => {
      const { groupOffsets, freeNodeOffsets } = grouping()
      group({
        groupOffsets: updateEntry(groupOffsets, id),
        freeNodeOffsets: updateEntry(freeNodeOffsets, id),
      })
    },
    tidyView: () => group({ groupOffsets: undefined, freeNodeOffsets: undefined }),

    addManualFrame: (label, nodeIds) => {
      const frames = grouping().frames ?? []
      const number = frames.length + 1
      const id = `frame-${Date.now().toString(36)}-${number}`
      const name = label.trim() || `Frame ${number}`
      group({ frames: [...frames, { id, label: name, nodeIds: [...new Set(nodeIds)], itemStyle: 'free' }] })
    },
    removeManualFrame: (id) => {
      const frames = grouping().frames?.filter((frame) => frame.id !== id)
      group({ frames: frames?.length ? frames : undefined })
    },

    revealNodesAcrossFilter: (nodeIds) =>
      set((state) => {
        if (nodeIds.length === 0) return state
        const next = new Set(state.revealOverrideNodeIds)
        for (const id of nodeIds) next.add(id)
        return { revealOverrideNodeIds: next }
      }),

    clearRevealOverrides: () => set({ revealOverrideNodeIds: new Set<string>() }),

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

    updateSummon: (patch) => set((state) => (state.summon ? { summon: { ...state.summon, ...patch } } : state)),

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
  }
})
