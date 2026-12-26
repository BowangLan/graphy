import { beforeEach, describe, expect, test } from 'vitest'
import type { EntityNodeType, MindMapDocument } from '../../graph/model'
import { createBlankDocument } from '../../graph/presets/blank'
import { createCrmNetworkDocument } from '../../graph/presets/crm-network'
import { createKnowledgeGraphDocument } from '../../graph/presets/knowledge-graph'
import { getDotPropertyOptions } from '../explore/explore-helpers'
import {
  createDefaultSheetConfig,
  getActiveView,
  GRAPH_VIEW_ID,
  resolveGraphLayout,
  useExploreStore,
  type ViewConfig,
  type ViewKind,
} from '../state/explore'
import {
  changeSheetEntityType,
  convertMatrixMode,
  convertViewSpec,
  createCardGrid,
  describeView,
  NAME_SORT_KEY,
  VIEW_KINDS,
  type MatrixViewConfig,
} from './view-kinds'

const DEAL: EntityNodeType = 'entity:deal'
const COMPANY: EntityNodeType = 'entity:company'
const PAPER: EntityNodeType = 'entity:paper'

const crm = createCrmNetworkDocument()
const papers = createKnowledgeGraphDocument()
const board: ViewConfig = { kind: 'board', entityType: DEAL, propertyKey: 'stage' }

const withDefaultGroup = (
  document: MindMapDocument,
  type: EntityNodeType,
  defaultGroupBy: string,
): MindMapDocument => ({
  ...document,
  entityTypes: document.entityTypes?.map((entry) =>
    entry.type === type ? { ...entry, defaultGroupBy } : entry,
  ),
})

/** Entities of these types, with no properties or relationships. */
const withoutProperties = (...types: EntityNodeType[]): MindMapDocument => ({
  ...createBlankDocument(),
  nodes: [],
  edges: [],
  entityTypes: crm.entityTypes!
    .filter(({ type }) => types.includes(type))
    .map((entry) => ({ ...entry, attributes: [] })),
})

describe('convertViewSpec', () => {
  test('keeps the same spec for the same kind', () => {
    expect(convertViewSpec(board, 'board', crm)).toBe(board)
  })

  test('keeps the entity type and property between table, board and timeline', () => {
    const table = convertViewSpec(board, 'sheet', crm)
    expect(table).toEqual({
      kind: 'sheet',
      config: createDefaultSheetConfig(DEAL, { groupBy: 'stage' }),
    })
    const timeline = convertViewSpec(table, 'timeline', crm)
    expect(timeline).toEqual({ ...board, kind: 'timeline' })
    expect(convertViewSpec(timeline, 'board', crm)).toEqual(board)
  })

  test('picks a property that suits the kind when there is none to keep', () => {
    const table: ViewConfig = {
      kind: 'sheet',
      config: createDefaultSheetConfig(PAPER),
    }
    expect(convertViewSpec(table, 'timeline', papers)).toEqual({
      kind: 'timeline',
      entityType: PAPER,
      propertyKey: 'year',
    })
    const gone: ViewConfig = { ...board, propertyKey: 'removed' }
    expect(convertViewSpec(gone, 'sheet', crm)).toMatchObject({
      config: { groupBy: null },
    })
    expect(
      convertViewSpec(
        { kind: 'sheet', config: createDefaultSheetConfig(DEAL) },
        'board',
        crm,
      ),
    ).toEqual(board)
  })

  test('a table falls back to the default grouping of its type', () => {
    const document = withDefaultGroup(crm, DEAL, 'stage')
    const grid = createCardGrid(document, DEAL)
    expect(convertViewSpec(grid, 'sheet', document)).toMatchObject({
      config: { entityType: DEAL, groupBy: 'stage' },
    })
  })

  test('a matrix starts as a card grid with two different axes', () => {
    const matrix = convertViewSpec(board, 'matrix', crm) as MatrixViewConfig
    const keys = getDotPropertyOptions(crm, DEAL).map(({ value }) => value)
    expect(matrix).toMatchObject({
      mode: 'card-grid',
      entityType: DEAL,
      colKey: 'stage',
    })
    expect(keys).toContain(matrix.rowKey)
    expect(matrix.rowKey).not.toBe('stage')
  })

  test('a matrix compares types when the type has no properties', () => {
    const document = withoutProperties(DEAL, COMPANY)
    const matrix = convertViewSpec({ ...board, propertyKey: '' }, 'matrix', document)
    expect(matrix).toEqual({
      kind: 'matrix',
      mode: 'relation-matrix',
      rowType: DEAL,
      colType: COMPANY,
      maxHops: 1,
    })
    expect(convertViewSpec(matrix, 'board', document)).toEqual({
      ...board,
      propertyKey: '',
    })
  })

  test('uses the first entity type from a graph or for a type that is gone', () => {
    const first = crm.entityTypes![0].type
    const gone: ViewConfig = { ...board, entityType: 'entity:gone' }
    for (const spec of [{ kind: 'graph' }, gone] as ViewConfig[]) {
      expect(convertViewSpec(spec, 'sheet', crm)).toMatchObject({
        config: { entityType: first },
      })
    }
  })

  test('only a graph works without entity types', () => {
    const blank = { ...createBlankDocument(), nodes: [], entityTypes: [] }
    const graph: ViewConfig = { kind: 'graph', layout: 'cloud' }
    expect(convertViewSpec(graph, 'board', blank)).toBe(graph)
    expect(convertViewSpec(board, 'graph', blank)).toEqual({ kind: 'graph' })
  })
})

describe('convertMatrixMode', () => {
  test('keeps the entity type both ways and fills in the rest', () => {
    const grid = createCardGrid(crm, DEAL)
    expect(convertMatrixMode(grid, 'card-grid', crm)).toBe(grid)

    const relation = convertMatrixMode(grid, 'relation-matrix', crm)
    expect(Object.keys(relation).sort()).toEqual(
      ['colType', 'kind', 'maxHops', 'mode', 'rowType'],
    )
    expect(relation).toMatchObject({ rowType: DEAL, maxHops: 1 })
    expect(relation.colType).not.toBe(DEAL)

    // The columns are a type that has relationships with the rows.
    const typeOf = new Map(crm.nodes.map(({ id, type }) => [id, type]))
    const isLinked = crm.edges.some(({ from, to }) => {
      const pair = [typeOf.get(from.nodeId), typeOf.get(to.nodeId)]
      return pair.includes(DEAL) && pair.includes(relation.colType)
    })
    expect(isLinked).toBe(true)

    expect(convertMatrixMode(relation, 'card-grid', crm)).toEqual(grid)
  })

  test('compares a type with itself when it is the only one', () => {
    const document = withoutProperties(DEAL)
    const grid = createCardGrid(document, DEAL)
    expect(grid).toEqual({ kind: 'matrix', mode: 'card-grid', entityType: DEAL })
    expect(convertMatrixMode(grid, 'relation-matrix', document)).toMatchObject({
      rowType: DEAL,
      colType: DEAL,
    })
  })
})

describe('changeSheetEntityType', () => {
  const config = createDefaultSheetConfig(DEAL, {
    sortKey: 'arr',
    sortDir: 'desc',
    groupBy: 'stage',
    filterQuery: 'type:Deal',
    alignNeighbors: true,
    compactMatches: true,
    visibleKeys: ['arr'],
    rollups: [{ id: 'r', label: 'R', aggregation: 'count', hops: [] }],
  })

  test('drops what belonged to the old type and seeds the grouping', () => {
    const document = withDefaultGroup(crm, COMPANY, 'segment')
    expect(changeSheetEntityType(config, COMPANY, document)).toEqual(
      createDefaultSheetConfig(COMPANY, {
        groupBy: 'segment',
        alignNeighbors: true,
        compactMatches: true,
      }),
    )
    expect(changeSheetEntityType(config, DEAL, document)).toBe(config)
  })

  test('keeps a sort the new type also has', () => {
    const byName = { ...config, sortKey: NAME_SORT_KEY }
    expect(changeSheetEntityType(byName, COMPANY, crm)).toMatchObject({
      sortKey: NAME_SORT_KEY,
      sortDir: 'desc',
      groupBy: null,
    })
  })
})

describe('switching the kind of saved views', () => {
  const store = () => useExploreStore.getState()
  const spec = () => getActiveView(store()).spec
  const switchTo = (kind: ViewKind) =>
    store().updateActiveViewSpec((prev) => convertViewSpec(prev, kind, crm))
  const kinds = VIEW_KINDS.map(({ value }) => value)

  beforeEach(() => store().resetExplore())

  test.each(kinds.flatMap((from) => kinds.map((to) => [from, to] as const)))(
    'a view goes from %s to %s in place',
    (from, to) => {
      const id = store().createView({ name: 'Q4 Deals', spec: board })
      switchTo(from)
      switchTo(to)
      expect(spec().kind).toBe(to)
      expect(store().views).toHaveLength(2)
      expect(getActiveView(store())).toMatchObject({ id, name: 'Q4 Deals' })
      expect(store().activeMode === null).toBe(to === 'graph')
    },
  )

  test('keeps the type and property on the way through the other kinds', () => {
    store().createView({ name: 'Q4 Deals', spec: board })
    for (const kind of ['timeline', 'sheet', 'board'] as const) switchTo(kind)
    expect(spec()).toEqual(board)
    switchTo('matrix')
    expect(spec()).toMatchObject({ entityType: DEAL, colKey: 'stage' })
    switchTo('board')
    expect(spec()).toMatchObject({ entityType: DEAL })
  })

  test('a new kind closes the inspection over it, other changes do not', () => {
    store().createView({ name: 'Q4 Deals', spec: board })
    store().setInspection({ kind: 'corral', tab: 'broken' })
    store().updateActiveViewSpec((prev) => ({ ...prev }))
    expect(store().activeInspection).not.toBeNull()
    switchTo('timeline')
    expect(store().activeInspection).toBeNull()
    expect(store().activeMode).toMatchObject({ kind: 'axis', isTimeline: true })
  })

  test('the home view stays a graph, whose layout can change', () => {
    for (const kind of kinds) switchTo(kind)
    expect(store().activeViewId).toBe(GRAPH_VIEW_ID)
    expect(spec()).toEqual({ kind: 'graph' })
    store().updateActiveViewSpec(() => ({ kind: 'graph', layout: 'cloud' }))
    expect(spec()).toEqual({ kind: 'graph', layout: 'cloud' })
  })

  test('more graph views can be added beside the home view', () => {
    const id = store().createView({ name: 'Graph 2', spec: { kind: 'graph' } })
    expect(id).not.toBe(GRAPH_VIEW_ID)
    expect(getActiveView(store())).toMatchObject({ id, pinned: true })
    store().updateActiveViewSpec(() => ({ kind: 'graph', layout: 'columns' }))
    store().selectView(GRAPH_VIEW_ID)
    expect(spec()).toEqual({ kind: 'graph' })
  })

  test('tabs are described by name and kind', () => {
    store().createView({ name: 'Q4 Deals', spec: board })
    const view = getActiveView(store())
    expect(describeView(view)).toBe('Q4 Deals · Board View')
    expect(describeView({ ...view, pinned: false })).toBe(
      'Q4 Deals · Board View · Unpinned',
    )
  })
})

test('an unset graph layout follows grouping, a chosen one does not', () => {
  const grouped = withDefaultGroup(crm, DEAL, 'stage').entityTypes
  expect(resolveGraphLayout({ kind: 'graph' }, crm.entityTypes)).toBe('freeform')
  expect(resolveGraphLayout({ kind: 'graph' }, grouped)).toBe('columns')
  expect(resolveGraphLayout({ kind: 'graph', columns: {} }, [])).toBe('columns')
  expect(
    resolveGraphLayout({ kind: 'graph', columns: {}, layout: 'freeform' }, grouped),
  ).toBe('freeform')
})
