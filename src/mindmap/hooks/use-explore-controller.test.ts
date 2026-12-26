import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Point, Rect } from '../../geometry'
import type { EntityNodeType, MindMapDocument, MindMapNode } from '../../graph/model'
import { createNode } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { getEntityProperty } from '../../graph/queries'
import { testEdge, testNode } from '../../graph/testing'
import { useExploreStore, type ViewConfig } from '../state/explore'
import { createTestStore, renderHookOnce } from './testing'
import { useExploreController } from './use-explore-controller'

const TASK = 'entity:task'
const PERSON = 'entity:person'

const entity = (
  id: string,
  type: EntityNodeType,
  properties: Record<string, string>,
): MindMapNode =>
  ({
    ...createNode(id, type, { x: 0, y: 0 }),
    data: {
      label: id,
      properties: Object.entries(properties).map(([key, value]) => ({ key, value })),
    },
  }) as MindMapNode

const createDocument = (): MindMapDocument => ({
  entityTypes: [TASK, PERSON].map((type) => ({
    type: type as EntityNodeType,
    label: type,
    icon: 'person',
    color: 'blue',
    colorMode: 'left',
  })),
  nodes: [
    entity('t1', TASK, { status: 'Open', team: 'Red' }),
    entity('t2', TASK, { status: 'Done', team: 'Blue' }),
    entity('t3', TASK, { team: 'Blue' }),
    entity('p1', PERSON, { status: 'Away' }),
    testNode('note'),
  ],
  edges: [],
})

beforeEach(() => {
  useExploreStore.getState().resetExplore()
})

function setup(spec?: ViewConfig, document = createDocument()) {
  if (spec) useExploreStore.getState().createView({ name: 'Test', spec })
  const store = createTestStore(document)
  const render = () =>
    renderHookOnce(store, () =>
      useExploreController({
        canvasRef: { current: null },
        heightOf: () => undefined,
        placementRef: { current: null },
        ghostSlotRef: { current: null },
        onRevealNode() {},
      }),
    )
  const { run } = store.getState()
  const doc = () => store.getState().graph.document
  const value = (id: string, key: string) =>
    getEntityProperty(doc().nodes.find((node) => node.id === id)!, key)
  return { store, run, doc, value, render }
}

const board: ViewConfig = { kind: 'board', entityType: TASK, propertyKey: 'status' }
const matrix: ViewConfig = {
  kind: 'matrix',
  mode: 'card-grid',
  entityType: TASK,
  colKey: 'status',
  rowKey: 'team',
}
const center = ({ x, y, width, height }: Rect): Point => ({
  x: x + width / 2,
  y: y + height / 2,
})

type Controller = ReturnType<typeof useExploreController>
const getScene = (controller: Controller, doc: MindMapDocument) =>
  controller.buildWorldChromeScene(doc)

function lanePoint(controller: Controller, doc: MindMapDocument, value: string | null) {
  const lane = getScene(controller, doc).axisGeometry!.lanes.find(
    (candidate) => candidate.value === value,
  )!
  return center(lane.rect)
}

function cellPoint(controller: Controller, doc: MindMapDocument, col: string, row: string) {
  const { cols, rows } = getScene(controller, doc).pivotGeometry!
  const c = cols.find(({ key }) => key === col)!
  const r = rows.find(({ key }) => key === row)!
  return center({ x: c.x, y: r.y, width: c.width, height: r.height })
}

describe('dropping on a Board lane', () => {
  test('changes only the selected nodes of its type', () => {
    const { run, doc, value, render } = setup(board)
    run(ops.selectNodes(['t1', 't3', 'p1', 'note']))
    const controller = render()
    controller.onItemDragStart('t1')
    const point = lanePoint(controller, doc(), 'Done')
    controller.onItemDragEnd('t1', point, point)
    expect(value('t1', 'status')).toBe('Done')
    expect(value('t3', 'status')).toBe('Done')
    expect(value('p1', 'status')).toBe('Away')
  })

  test('leaves hidden selected nodes alone', () => {
    const document = createDocument()
    document.edges = [{ ...testEdge('t1', 't2'), label: 'blocks' }]
    document.edges.push({ ...testEdge('t3', 'p1'), label: 'owner' })
    const { run, doc, value, render } = setup(board, document)
    useExploreStore.getState().toggleHiddenEdgeLabel('owner')
    useExploreStore.getState().setHideUnconnectedByFilter(true)
    run(ops.selectNodes(['t1', 't3']))
    const controller = render()
    const point = lanePoint(controller, doc(), 'Done')
    controller.onItemDragEnd('t1', point, point)
    expect(value('t1', 'status')).toBe('Done')
    expect(value('t3', 'status')).toBeUndefined()
  })

  test.each(['Done', null])('does nothing with no compatible node, on %s', (lane) => {
    const { store, run, doc, render } = setup(board)
    run(ops.selectNodes(['p1', 'note']))
    const controller = render()
    const before = store.getState()
    const point = lanePoint(controller, doc(), lane)
    controller.onItemDragEnd('p1', point, point)
    expect(store.getState()).toBe(before)
  })

  test('changes nothing when the drag is cancelled', () => {
    const { store, run, doc, render } = setup(board)
    run(ops.selectNodes(['t1']))
    const controller = render()
    const before = store.getState()
    controller.onItemDragStart('t1')
    const point = lanePoint(controller, doc(), 'Done')
    controller.onScreenPointerMove(point, point)
    expect(getScene(controller, doc()).dragPreview).toMatchObject({ nodeId: 't1' })
    controller.onItemDragCancel('t1')
    expect(store.getState()).toBe(before)
    expect(getScene(controller, doc()).dragPreview).toBeNull()
    expect(controller.getDragActiveNodeIds()).toBeNull()
  })
})

describe('dropping on a Matrix cell', () => {
  test('sets the row and column in one update', () => {
    const { store, run, doc, value, render } = setup(matrix)
    run(ops.selectNodes(['t1', 'p1']))
    const controller = render()
    const point = cellPoint(controller, doc(), 'Done', 'Blue')
    const onUpdate = vi.fn()
    store.subscribe(onUpdate)
    controller.onItemDragEnd('t1', point, point)
    expect(onUpdate).toHaveBeenCalledOnce()
    expect(value('t1', 'status')).toBe('Done')
    expect(value('t1', 'team')).toBe('Blue')
    expect(value('p1', 'team')).toBeUndefined()
  })

  test('removes a value under Unset together with setting the other', () => {
    const { store, doc, value, render } = setup(matrix)
    const controller = render()
    const point = cellPoint(controller, doc(), 'Unset', 'Blue')
    const onUpdate = vi.fn()
    store.subscribe(onUpdate)
    controller.onItemDragEnd('t1', point, point)
    expect(onUpdate).toHaveBeenCalledOnce()
    expect(value('t1', 'status')).toBeUndefined()
    expect(value('t1', 'team')).toBe('Blue')
  })
})

describe('Graph layout while hiding types', () => {
  const headerTypes = (controller: Controller, doc: MindMapDocument) =>
    getScene(controller, doc).sheetHeaders?.map(({ entityType }) => entityType)

  test('a filter does not start the column layout', () => {
    const document = createDocument()
    // Scattered, so there are no columns to label either.
    document.nodes = document.nodes.map((node, i) => ({ ...node, x: i * 400, y: i * 90 }))
    useExploreStore.getState().toggleHiddenType(PERSON)
    const { doc, render } = setup(undefined, document)
    expect(headerTypes(render(), doc())).toBeUndefined()
  })

  test('hidden types lose their column header', () => {
    const document = createDocument()
    document.nodes = document.nodes.map((node, i) => ({
      ...node,
      x: node.type === TASK ? 0 : 600,
      y: i * 90,
    }))
    const { doc, render } = setup(undefined, document)
    expect(headerTypes(render(), doc())).toEqual([TASK, PERSON])
    useExploreStore.getState().toggleHiddenType(PERSON)
    expect(headerTypes(render(), doc())).toEqual([TASK])
  })

  test('chosen columns still apply', () => {
    useExploreStore.getState().updateActiveViewSpec(() => ({ kind: 'graph', layout: 'columns' }))
    useExploreStore.getState().toggleHiddenType(PERSON)
    const document = createDocument()
    document.nodes = document.nodes.map((node, i) => ({ ...node, x: i * 400 }))
    const { doc, render } = setup(undefined, document)
    expect(headerTypes(render(), doc())).toEqual([TASK])
  })
})
