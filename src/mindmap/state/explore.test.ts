import { beforeEach, describe, expect, test } from 'vitest'
import { createBlankDocument } from '../../graph/presets/blank'
import { createCrmNetworkDocument } from '../../graph/presets/crm-network'
import { createKnowledgeGraphDocument } from '../../graph/presets/knowledge-graph'
import { createSystemArchitectureDocument } from '../../graph/presets/system-architecture'
import {
  createDefaultSheetConfig,
  createDefaultViewFilter,
  getActiveView,
  GRAPH_VIEW_ID,
  hasActiveViewFilter,
  isInspectionMode,
  resolveGraphColumn,
  updateGraphColumn,
  useExploreStore,
  viewSpecToExploreMode,
  type RibbonExploreMode,
} from './explore'

const sampleRibbon: RibbonExploreMode = {
  kind: 'ribbon',
  seedIds: ['n-1', 'n-2'],
  mode: 'paths',
  direction: 'downstream',
  maxHops: 4,
  directed: true,
  activePathIndex: 0,
  showAllPaths: false,
  extraNodeIds: new Set<string>(),
  isUnrolled: false,
}

beforeEach(() => {
  useExploreStore.getState().resetExplore()
})

describe('saved views & Graph invariant', () => {
  test('initializes with pinned Graph view and synchronized defaults', () => {
    const state = useExploreStore.getState()
    expect(state.views).toHaveLength(1)
    expect(state.activeViewId).toBe(GRAPH_VIEW_ID)
    expect(getActiveView(state)).toMatchObject({
      id: GRAPH_VIEW_ID,
      name: 'Graph',
      pinned: true,
      spec: { kind: 'graph' },
    })
    expect(state.activeInspection).toBeNull()
    expect(state.activeMode).toBeNull()
    expect(state.applyViewFilterInInspection).toBe(false)
    expect(state.revealOverrideNodeIds.size).toBe(0)
    expect(state.arrangePreview).toBeNull()
    expect(state.nodeTypeBarExpanded).toBeNull()
    expect(state.curtainMode).toBe('auto')
    expect(state.edgeLabelMode).toBe('auto')
    expect(state.semanticEdgeStyles).toBe(true)
  })

  test('Graph view cannot be unpinned, deleted, or mutated away from graph spec', () => {
    const store = useExploreStore.getState()
    store.setViewPinned(GRAPH_VIEW_ID, false)
    store.deleteView(GRAPH_VIEW_ID)
    store.updateActiveViewSpec(() => ({
      kind: 'board',
      entityType: 'entity:deal',
      propertyKey: 'stage',
    }))

    const state = useExploreStore.getState()
    expect(state.views).toHaveLength(1)
    expect(state.views[0]?.id).toBe(GRAPH_VIEW_ID)
    expect(state.views[0]?.pinned).toBe(true)
    expect(state.views[0]?.spec).toEqual({ kind: 'graph' })
    expect(state.activeMode).toBeNull()
  })

  test('createView saves, pins by default, selects, and syncs activeMode', () => {
    const store = useExploreStore.getState()
    store.setUnfoldedNode('n-1')
    store.setInspection(sampleRibbon)

    const id = store.createView({
      name: 'Deal Pipeline',
      spec: {
        kind: 'board',
        entityType: 'entity:deal',
        propertyKey: 'stage',
      },
      display: { edgeLabelMode: 'off' },
    })

    const state = useExploreStore.getState()
    expect(state.activeViewId).toBe(id)
    expect(state.activeInspection).toBeNull()
    expect(state.unfoldedNodeId).toBeNull()
    expect(state.edgeLabelMode).toBe('off')
    expect(state.activeMode).toEqual({
      kind: 'axis',
      entityType: 'entity:deal',
      propertyKey: 'stage',
      isTimeline: false,
    })
    expect(getActiveView(state).pinned).toBe(true)
  })

  test('saved != pinned: unpinning active view keeps it saved and returns to Graph', () => {
    const store = useExploreStore.getState()
    const id = store.createView({
      name: 'Paper Timeline',
      spec: {
        kind: 'timeline',
        entityType: 'entity:paper',
        propertyKey: 'year',
      },
    })

    store.setViewPinned(id, false)

    const state = useExploreStore.getState()
    expect(state.activeViewId).toBe(GRAPH_VIEW_ID)
    expect(state.activeMode).toBeNull()
    const saved = state.views.find((v) => v.id === id)
    expect(saved).toBeDefined()
    expect(saved?.pinned).toBe(false)

    // Selecting an unpinned saved view still works
    store.selectView(id)
    expect(useExploreStore.getState().activeViewId).toBe(id)
    expect(useExploreStore.getState().activeMode).toEqual({
      kind: 'axis',
      entityType: 'entity:paper',
      propertyKey: 'year',
      isTimeline: true,
    })
  })

  test('renameView, duplicateView (isolated copy), and deleteView work cleanly', () => {
    const store = useExploreStore.getState()
    const id = store.createView({
      name: 'Services',
      spec: {
        kind: 'sheet',
        config: createDefaultSheetConfig('entity:service', {
          sortKey: 'runtime',
          sortDir: 'desc',
        }),
      },
      filter: { hiddenTypes: new Set(['entity:queue']) },
      display: { curtainMode: 'stubs' },
    })

    store.renameView(id, '  Service Table  ')
    expect(useExploreStore.getState().views.find((v) => v.id === id)?.name).toBe(
      'Service Table',
    )

    // Blank rename is ignored
    store.renameView(id, '   ')
    expect(useExploreStore.getState().views.find((v) => v.id === id)?.name).toBe(
      'Service Table',
    )

    const copyId = store.duplicateView(id)
    expect(copyId).not.toBeNull()
    expect(store.duplicateView('does-not-exist')).toBeNull()

    const afterDup = useExploreStore.getState()
    expect(afterDup.activeViewId).toBe(copyId)
    const copy = afterDup.views.find((v) => v.id === copyId)
    expect(copy?.name).toBe('Service Table Copy')
    expect(copy?.pinned).toBe(true)
    expect(copy?.display.curtainMode).toBe('stubs')
    expect(copy?.filter.hiddenTypes.has('entity:queue')).toBe(true)

    // Mutating copy does not mutate original
    store.setCurtainMode('all')
    store.toggleHiddenType('entity:team')
    const original = useExploreStore
      .getState()
      .views.find((v) => v.id === id)
    expect(original?.display.curtainMode).toBe('stubs')
    expect(original?.filter.hiddenTypes.has('entity:team')).toBe(false)

    // Deleting active view falls back to Graph
    store.deleteView(copyId!)
    expect(useExploreStore.getState().activeViewId).toBe(GRAPH_VIEW_ID)
    expect(useExploreStore.getState().views.some((v) => v.id === copyId)).toBe(
      false,
    )
  })

  test('older Graph overrides survive loading and reset without losing other settings', () => {
    const store = useExploreStore.getState()
    const entity = createCrmNetworkDocument().entityTypes![0]
    const type = entity.type
    const id = `type:${type}`
    const sort = { key: 'name', dir: 'asc' } as const
    const offset = { x: 42, y: 1 }
    const grouping = {
      groupItemStyles: { [id]: 'grid' as const },
      groupOffsets: { [id]: offset },
      subGroupBy: 'stage',
    }
    store.createView({
      name: 'Legacy',
      spec: { kind: 'graph', columns: { [type]: { view: 'list', sort } } },
      grouping,
    })
    const current = () => {
      const view = getActiveView(useExploreStore.getState())
      if (view.spec.kind !== 'graph') throw Error('Expected a Graph view')
      return resolveGraphColumn(entity, view.spec.columns?.[type], view.grouping)
    }
    expect(current()).toMatchObject({ view: 'grid', groupBy: 'stage', sort })
    store.updateActiveViewSpec((spec) => updateGraphColumn(spec, type, { view: 'free', groupBy: null }))
    expect(current()).toMatchObject({ view: 'free', groupBy: null })
    store.setDefaultItemStyle('table')
    expect(current()).toMatchObject({ view: 'table', groupBy: null, sort })
    expect(getActiveView(useExploreStore.getState()).grouping.groupOffsets?.[id]).toEqual(offset)
    expect(grouping.groupItemStyles[id]).toBe('grid')
  })

  test('Graph visibility and column choices survive switching to a saved table', () => {
    const store = useExploreStore.getState()
    const type = 'entity:service'
    store.updateActiveViewSpec((spec) => updateGraphColumn(spec, type, { view: 'grid' }))
    store.updateActiveViewSpec((spec) => updateGraphColumn(spec, type, { groupBy: null }))
    store.toggleHiddenType(type)
    store.openOrSelectSheetView(type, 'Service', 'owner')
    expect(useExploreStore.getState().hiddenTypes.has(type)).toBe(false)
    expect(useExploreStore.getState().activeMode).toMatchObject({ groupBy: 'owner' })
    store.selectView(GRAPH_VIEW_ID)
    expect(useExploreStore.getState().hiddenTypes.has(type)).toBe(true)
    expect(getActiveView(useExploreStore.getState()).spec).toMatchObject({
      columns: { [type]: { view: 'grid', groupBy: null } },
    })
    store.openOrSelectSheetView(type, 'Service', 'status')
    expect(useExploreStore.getState().activeMode).toMatchObject({ groupBy: 'owner' })
  })

  test('hiding a type leaves the layout of Graph alone', () => {
    const store = useExploreStore.getState()
    const spec = () => getActiveView(useExploreStore.getState()).spec
    store.toggleHiddenType('entity:team')
    expect(spec()).toEqual({ kind: 'graph' })
    store.updateActiveViewSpec(() => ({ kind: 'graph', layout: 'cloud' }))
    store.toggleHiddenType('entity:team')
    expect(spec()).toEqual({ kind: 'graph', layout: 'cloud' })
  })

  test('openOrSelectSheetView creates once and re-pins existing sheet view', () => {
    const store = useExploreStore.getState()
    const firstId = store.openOrSelectSheetView('entity:service', 'Service')
    expect(useExploreStore.getState().activeViewId).toBe(firstId)
    expect(getActiveView(useExploreStore.getState()).name).toBe('Service Table')

    store.setViewPinned(firstId, false)
    expect(useExploreStore.getState().activeViewId).toBe(GRAPH_VIEW_ID)

    const secondId = store.openOrSelectSheetView('entity:service', 'Service')
    expect(secondId).toBe(firstId)
    const state = useExploreStore.getState()
    expect(state.activeViewId).toBe(firstId)
    expect(getActiveView(state).pinned).toBe(true)
    expect(state.views.filter((v) => v.spec.kind === 'sheet')).toHaveLength(1)
  })
})

describe('per-view filter & display synchronization', () => {
  test('display & filter setters mutate active view and stay isolated across views', () => {
    const store = useExploreStore.getState()

    // Mutate Graph view display & filter
    store.cycleCurtainMode() // auto -> quiet
    expect(useExploreStore.getState().curtainMode).toBe('quiet')
    store.cycleCurtainMode() // quiet -> stubs
    expect(useExploreStore.getState().curtainMode).toBe('stubs')
    store.cycleCurtainMode() // stubs -> all
    expect(useExploreStore.getState().curtainMode).toBe('all')
    store.cycleCurtainMode() // all -> auto
    expect(useExploreStore.getState().curtainMode).toBe('auto')

    store.setCurtainMode('quiet')
    store.setEdgeLabelMode('always')
    store.setSemanticEdgeStyles(false)
    store.toggleHiddenType('entity:team')
    store.onlyEdgeLabel('WRITES', ['READS', 'WRITES', 'OWNS'])
    store.setHideUnconnectedByFilter(true)

    const graphState = useExploreStore.getState()
    expect(hasActiveViewFilter(getActiveView(graphState).filter)).toBe(true)
    expect(graphState.hiddenTypes.has('entity:team')).toBe(true)
    expect([...graphState.hiddenEdgeLabels].sort()).toEqual(['OWNS', 'READS'])
    expect(graphState.hideUnconnectedByFilter).toBe(true)

    // Create another view with clean defaults
    const matrixId = store.createView({
      name: 'Service × Database',
      spec: {
        kind: 'matrix',
        mode: 'relation-matrix',
        rowType: 'entity:service',
        colType: 'entity:database',
        maxHops: 1,
      },
    })

    const matrixState = useExploreStore.getState()
    expect(matrixState.activeViewId).toBe(matrixId)
    expect(matrixState.curtainMode).toBe('auto')
    expect(matrixState.edgeLabelMode).toBe('auto')
    expect(matrixState.semanticEdgeStyles).toBe(true)
    expect(matrixState.hiddenTypes.size).toBe(0)
    expect(matrixState.hiddenEdgeLabels.size).toBe(0)
    expect(matrixState.hideUnconnectedByFilter).toBe(false)
    expect(hasActiveViewFilter(getActiveView(matrixState).filter)).toBe(false)

    // Switch back to Graph -> Graph's filter & display return intact
    store.selectView(GRAPH_VIEW_ID)
    const restoredGraph = useExploreStore.getState()
    expect(restoredGraph.curtainMode).toBe('quiet')
    expect(restoredGraph.edgeLabelMode).toBe('always')
    expect(restoredGraph.semanticEdgeStyles).toBe(false)
    expect(restoredGraph.hiddenTypes.has('entity:team')).toBe(true)
    expect(restoredGraph.hideUnconnectedByFilter).toBe(true)

    // Reset active view filters clears everything on active view only
    store.resetActiveViewFilters()
    const cleared = useExploreStore.getState()
    expect(hasActiveViewFilter(getActiveView(cleared).filter)).toBe(false)
    expect(cleared.hiddenTypes.size).toBe(0)
    expect(cleared.hiddenEdgeLabels.size).toBe(0)
    expect(cleared.hideUnconnectedByFilter).toBe(false)
  })

  test('hasActiveViewFilter detects each filter dimension independently', () => {
    expect(hasActiveViewFilter(createDefaultViewFilter())).toBe(false)
    expect(
      hasActiveViewFilter(
        createDefaultViewFilter({ hiddenTypes: new Set(['entity:deal']) }),
      ),
    ).toBe(true)
    expect(
      hasActiveViewFilter(
        createDefaultViewFilter({ hiddenEdgeLabels: new Set(['OWNS']) }),
      ),
    ).toBe(true)
    expect(
      hasActiveViewFilter(
        createDefaultViewFilter({ hideUnconnectedByFilter: true }),
      ),
    ).toBe(true)
  })
})

describe('decoupled inspection vs active view & backwards-compatible setActiveMode', () => {
  test('inspection overlays active view and clearInspection restores active view', () => {
    const store = useExploreStore.getState()
    const boardId = store.createView({
      name: 'Pipeline Board',
      spec: {
        kind: 'board',
        entityType: 'entity:deal',
        propertyKey: 'stage',
      },
    })

    store.setInspection(sampleRibbon)
    store.setHygieneOpen(true)
    store.setApplyViewFilterInInspection(true)

    const duringInspection = useExploreStore.getState()
    expect(duringInspection.activeViewId).toBe(boardId)
    expect(duringInspection.activeInspection).toEqual(sampleRibbon)
    expect(duringInspection.activeMode).toEqual(sampleRibbon)
    expect(isInspectionMode(duringInspection.activeMode)).toBe(true)
    expect(duringInspection.applyViewFilterInInspection).toBe(true)

    store.clearInspection()

    const afterInspection = useExploreStore.getState()
    expect(afterInspection.activeViewId).toBe(boardId)
    expect(afterInspection.activeInspection).toBeNull()
    expect(afterInspection.hygieneOpen).toBe(false)
    expect(afterInspection.applyViewFilterInInspection).toBe(false)
    expect(afterInspection.activeMode).toEqual({
      kind: 'axis',
      entityType: 'entity:deal',
      propertyKey: 'stage',
      isTimeline: false,
    })
    expect(isInspectionMode(afterInspection.activeMode)).toBe(false)
  })

  test('setActiveMode and clearActiveMode preserve backwards compatibility', () => {
    const store = useExploreStore.getState()

    // Enter sheet mode from Graph -> creates a sheet view
    store.setActiveMode({
      kind: 'sheet',
      ...createDefaultSheetConfig('entity:deal'),
    })
    const sheetViewId = useExploreStore.getState().activeViewId
    expect(sheetViewId).not.toBe(GRAPH_VIEW_ID)
    expect(useExploreStore.getState().activeMode?.kind).toBe('sheet')

    // Updater on same ViewKind mutates active sheet view in place
    store.setActiveMode((prev) =>
      prev?.kind === 'sheet'
        ? { ...prev, sortKey: 'arr', sortDir: 'desc' }
        : prev,
    )
    expect(useExploreStore.getState().activeViewId).toBe(sheetViewId)
    expect(useExploreStore.getState().views).toHaveLength(2)
    expect(getActiveView(useExploreStore.getState()).spec).toEqual({
      kind: 'sheet',
      config: createDefaultSheetConfig('entity:deal', {
        sortKey: 'arr',
        sortDir: 'desc',
      }),
    })

    // Setting an inspection mode via setActiveMode does not change activeViewId
    store.setActiveMode(sampleRibbon)
    expect(useExploreStore.getState().activeViewId).toBe(sheetViewId)
    expect(useExploreStore.getState().activeInspection).toEqual(sampleRibbon)

    // First clearActiveMode exits inspection back to sheet view
    store.clearActiveMode()
    expect(useExploreStore.getState().activeInspection).toBeNull()
    expect(useExploreStore.getState().activeViewId).toBe(sheetViewId)
    expect(useExploreStore.getState().activeMode?.kind).toBe('sheet')

    // Second clearActiveMode exits sheet view back to Graph
    store.clearActiveMode()
    expect(useExploreStore.getState().activeViewId).toBe(GRAPH_VIEW_ID)
    expect(useExploreStore.getState().activeMode).toBeNull()
  })

  test('viewSpecToExploreMode maps every ViewConfig variant accurately', () => {
    expect(viewSpecToExploreMode({ kind: 'graph' })).toBeNull()
    expect(
      viewSpecToExploreMode({
        kind: 'matrix',
        mode: 'relation-matrix',
        rowType: 'entity:service',
        colType: 'entity:database',
        maxHops: 2,
      }),
    ).toEqual({
      kind: 'pivot',
      mode: 'relation-matrix',
      rowType: 'entity:service',
      colType: 'entity:database',
      maxHops: 2,
    })
  })
})

describe('reveal overrides, arrange preview & nodeTypeBarExpanded', () => {
  test('revealOverrideNodeIds is non-destructive and cleared on selectView / clearRevealOverrides', () => {
    const store = useExploreStore.getState()
    store.toggleHiddenType('entity:service')
    store.revealNodesAcrossFilter(['svc-auth', 'svc-orders'])

    let state = useExploreStore.getState()
    expect(state.hiddenTypes.has('entity:service')).toBe(true)
    expect([...state.revealOverrideNodeIds].sort()).toEqual([
      'svc-auth',
      'svc-orders',
    ])

    store.clearRevealOverrides()
    state = useExploreStore.getState()
    expect(state.revealOverrideNodeIds.size).toBe(0)
    expect(state.hiddenTypes.has('entity:service')).toBe(true)

    store.revealNodesAcrossFilter(['svc-auth'])
    store.selectView(GRAPH_VIEW_ID)
    expect(useExploreStore.getState().revealOverrideNodeIds.size).toBe(0)
  })

  test('setArrangePreview and setNodeTypeBarExpanded store state properly', () => {
    const store = useExploreStore.getState()
    store.setArrangePreview({
      layout: 'cloud',
      snapshot: {
        camera: { x: 0, y: 0, zoom: 1 },
        selection: { kind: 'nodes', ids: ['n-1'] },
      },
    })
    store.setNodeTypeBarExpanded(true)

    const state = useExploreStore.getState()
    expect(state.arrangePreview?.layout).toBe('cloud')
    expect(state.nodeTypeBarExpanded).toBe(true)

    store.setArrangePreview(null)
    store.setNodeTypeBarExpanded(null)
    expect(useExploreStore.getState().arrangePreview).toBeNull()
    expect(useExploreStore.getState().nodeTypeBarExpanded).toBeNull()
  })
})

describe('initViewsForPreset', () => {
  test('blank preset seeds only Graph view', () => {
    const doc = createBlankDocument()
    useExploreStore.getState().initViewsForPreset('blank', doc)

    const state = useExploreStore.getState()
    expect(state.activeViewId).toBe(GRAPH_VIEW_ID)
    expect(state.views.map((v) => v.name)).toEqual(['Graph'])
  })

  test('system-architecture preset seeds Graph + Service × Database matrix', () => {
    const doc = createSystemArchitectureDocument()
    useExploreStore.getState().initViewsForPreset('system-architecture', doc)

    const state = useExploreStore.getState()
    expect(state.activeViewId).toBe(GRAPH_VIEW_ID)
    expect(state.views).toHaveLength(2)
    expect(state.views[1]).toMatchObject({
      name: 'Service × Database',
      pinned: true,
      spec: {
        kind: 'matrix',
        mode: 'relation-matrix',
        rowType: 'entity:service',
        colType: 'entity:database',
        maxHops: 1,
      },
    })

    // Skips matrix if entity types are absent
    useExploreStore
      .getState()
      .initViewsForPreset('system-architecture', createBlankDocument())
    expect(useExploreStore.getState().views).toHaveLength(1)
  })

  test('crm-network preset seeds Graph + Pipeline Board + ARR Table', () => {
    const doc = createCrmNetworkDocument()
    useExploreStore.getState().initViewsForPreset('crm-network', doc)

    const state = useExploreStore.getState()
    expect(state.activeViewId).toBe(GRAPH_VIEW_ID)
    expect(state.views.map((v) => v.name)).toEqual([
      'Graph',
      'Pipeline Board',
      'ARR Table',
    ])
    expect(state.views[1]?.spec).toEqual({
      kind: 'board',
      entityType: 'entity:deal',
      propertyKey: 'stage',
    })
    expect(state.views[2]?.spec).toEqual({
      kind: 'sheet',
      config: createDefaultSheetConfig('entity:deal', {
        sortKey: 'arr',
        sortDir: 'desc',
      }),
    })
  })

  test('knowledge-graph preset seeds Graph + Paper Timeline with edgeLabelMode off', () => {
    const doc = createKnowledgeGraphDocument()
    useExploreStore.getState().initViewsForPreset('knowledge-graph', doc)

    const state = useExploreStore.getState()
    expect(state.activeViewId).toBe(GRAPH_VIEW_ID)
    expect(state.edgeLabelMode).toBe('auto')
    expect(state.views).toHaveLength(2)

    const timeline = state.views[1]!
    expect(timeline.name).toBe('Paper Timeline')
    expect(timeline.pinned).toBe(true)
    expect(timeline.spec).toEqual({
      kind: 'timeline',
      entityType: 'entity:paper',
      propertyKey: 'year',
    })
    expect(timeline.display.edgeLabelMode).toBe('off')

    // Selecting Paper Timeline syncs its edgeLabelMode to top-level state
    useExploreStore.getState().selectView(timeline.id)
    expect(useExploreStore.getState().edgeLabelMode).toBe('off')
  })
})

test('ribbon navigation wraps paths and resets traversal settings when tracing', () => {
  const store = useExploreStore.getState()
  store.setUnfoldedNode('a')
  store.openRibbon(['a', 'b'], 'both', true)
  expect(useExploreStore.getState()).toMatchObject({
    unfoldedNodeId: null,
    activeInspection: { mode: 'paths', directed: false, maxHops: 6, isUnrolled: true, activePathIndex: 0 },
  })
  store.stepRibbon(-1, 3)
  expect(useExploreStore.getState().activeMode).toMatchObject({ activePathIndex: 2 })
  store.stepRibbon(1, 3)
  expect(useExploreStore.getState().activeMode).toMatchObject({ activePathIndex: 0 })
  store.openRibbon(['a'], 'upstream')
  expect(useExploreStore.getState().activeMode).toMatchObject({
    mode: 'trace', direction: 'upstream', directed: true, maxHops: Infinity, isUnrolled: false, showAllPaths: true,
  })
})
