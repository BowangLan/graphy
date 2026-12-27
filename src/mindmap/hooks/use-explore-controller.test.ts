import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Point, Rect } from '../../geometry'
import type { EntityNodeType, MindMapDocument, MindMapNode } from '../../graph/model'
import { createNode } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { getEntityProperty } from '../../graph/queries'
import { testEdge, testNode } from '../../graph/testing'
import { getActiveView, updateGraphColumn, useExploreStore, type ViewConfig } from '../state/explore'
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
  const lane = getScene(controller, doc).groups!.find(
    (candidate) => candidate.propertyValue === value,
  )!
  return center(lane.rect)
}

function cellPoint(controller: Controller, doc: MindMapDocument, col: string, row: string) {
  const column = getScene(controller, doc).groups!.find(({ label }) => label === col)!
  return center(column.subGroups!.find(({ label }) => label === row)!.rect)
}

describe('dropping on a Board lane', () => {
  test('creation uses the lane margin but never treats a matrix column as a lane', () => {
    const { render, doc } = setup(board)
    const controller = render()
    const lane = getScene(controller, doc()).groups!.find((group) => group.propertyValue === 'Done')!
    const x = center(lane.rect).x
    expect(controller.getAxisLaneAt({ x, y: lane.rect.y - 32 })).toEqual({
      entityType: TASK, propertyKey: 'status', value: 'Done',
    })
    expect(controller.getAxisLaneAt({ x, y: lane.rect.y - 33 })).toBeNull()

    const grid = setup(matrix)
    const matrixController = grid.render()
    expect(matrixController.getAxisLaneAt(cellPoint(matrixController, grid.doc(), 'Done', 'Blue'))).toBeNull()
  })

  test('previews a move for peers even when the grabbed card is already in the lane', () => {
    const { run, doc, value, render } = setup(board)
    run(ops.selectNodes(['t1', 't2']))
    const controller = render()
    const point = lanePoint(controller, doc(), 'Done')
    controller.onItemDragStart('t2')
    controller.onScreenPointerMove(point, point)
    expect(getScene(controller, doc()).groupDropPreview?.targetGroupId).toBe('prop:status:Done')
    controller.onItemDragEnd('t2', point, point)
    expect(value('t1', 'status')).toBe('Done')
  })

  test('only clears offsets of cards that moved, across Free lanes', () => {
    const { run, doc, render } = setup(board)
    const explore = useExploreStore.getState()
    explore.setDefaultItemStyle('free')
    const offset = { x: 9, y: 3 }
    for (const [lane, id] of [['Open', 't1'], ['Done', 't2'], ['Unset', 't3']]) {
      explore.setFreeNodeOffset('prop:status:' + lane, id, offset)
    }
    run(ops.selectNodes(['t1', 't2', 't3']))
    const controller = render()
    const point = lanePoint(controller, doc(), 'Done')
    controller.onItemDragStart('t1')
    controller.onItemDragEnd('t1', point, point)
    const offsets = getActiveView(useExploreStore.getState()).grouping.freeNodeOffsets
    expect(offsets?.['prop:status:Open']?.t1).toBeUndefined()
    expect(offsets?.['prop:status:Unset']?.t3).toBeUndefined()
    expect(offsets?.['prop:status:Done']?.t2).toEqual(offset)
  })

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

  test('a drop outside the highlighted lane does not assign its value', () => {
    const { doc, render, value } = setup(board)
    const controller = render()
    const lane = getScene(controller, doc()).groups!.find((l) => l.propertyValue === 'Done')!
    const point = { x: center(lane.rect).x, y: lane.rect.y - 1 }
    controller.onItemDragStart('t1')
    controller.onScreenPointerMove(point, point)
    expect(getScene(controller, doc()).groupDropPreview).toBeNull()
    controller.onItemDragEnd('t1', point, point)
    expect(value('t1', 'status')).toBe('Open')
  })

  test('a mixed Graph selection previews the eligible peer in another column', () => {
    const { run, doc, render, value } = setup({
      kind: 'graph',
      layout: 'columns',
      columns: { [TASK]: { groupBy: 'status' } },
    })
    run(ops.selectNodes(['t1', 'p1']))
    const controller = render()
    const tasks = getScene(controller, doc()).groups!.find((g) => g.entityType === TASK)!
    const done = tasks.subGroups!.find((g) => g.propertyValue === 'Done')!
    const point = center(done.rect)
    controller.onItemDragStart('p1')
    controller.onScreenPointerMove(point, point)
    expect(getScene(controller, doc()).groupDropPreview).toMatchObject({
      targetGroupId: done.id, nodeId: 't1',
    })
    controller.onItemDragEnd('p1', point, point)
    expect(value('t1', 'status')).toBe('Done')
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
    expect(getScene(controller, doc()).groupDropPreview).toMatchObject({ nodeId: 't1' })
    controller.onItemDragCancel('t1')
    expect(store.getState()).toBe(before)
    expect(getScene(controller, doc()).groupDropPreview).toBeNull()
    expect(controller.getDragActiveNodeIds()).toBeNull()
  })
})

describe('dropping on a Matrix cell', () => {
  test('a rejected cell assignment has no preview and preserves Free offsets', () => {
    const document = createDocument()
    document.entityTypes![0].attributes = [
      { key: 'team', kind: 'singleChoice', options: ['Red'] },
    ]
    const { doc, render } = setup(matrix, document)
    const explore = useExploreStore.getState()
    explore.setDefaultItemStyle('free')
    const owner = getScene(render(), doc()).groups!.find((g) => g.nodeIds.includes('t1'))!
    const offset = { x: 12, y: 4 }
    explore.setFreeNodeOffset(owner.id, 't1', offset)
    const controller = render()
    const point = cellPoint(controller, doc(), 'Done', 'Blue')
    const before = doc()
    controller.onItemDragStart('t1')
    controller.onItemMove('t1', point.x, point.y)
    controller.onScreenPointerMove(point, point)
    const preview = getScene(controller, doc()).groupDropPreview
    controller.onItemDragEnd('t1', point, point)
    expect(doc()).toBe(before)
    expect(getActiveView(useExploreStore.getState()).grouping.freeNodeOffsets?.[owner.id]?.t1).toEqual(offset)
    expect(preview).toBeNull()
  })

  test('a local Free drag within one Matrix cell keeps its new position', () => {
    const { doc, render } = setup(matrix)
    useExploreStore.getState().setDefaultItemStyle('free')
    const controller = render()
    const card = controller.placedNodes.find((node) => node.id === 't1')!
    const point = cellPoint(controller, doc(), 'Open', 'Red')
    const before = doc()
    controller.onItemDragStart(card.id)
    controller.onItemMove(card.id, card.x + 7, card.y + 4)
    controller.onScreenPointerMove(point, point)
    expect(getScene(controller, doc()).groupDropPreview).toBeNull()
    controller.onItemDragEnd(card.id, point, point)
    expect(doc()).toBe(before)
    // The Matrix recenters when a cell grows. Check the displacement inside the cell.
    const cell = (c: Controller) => getScene(c, doc()).groups!
      .flatMap((g) => g.subGroups ?? []).find((g) => g.nodeIds.includes(card.id))!.rect
    const after = render()
    const moved = after.placedNodes.find((node) => node.id === card.id)!
    expect(moved.x - cell(after).x).toBe(card.x - cell(controller).x + 7)
    expect(moved.y - cell(after).y).toBe(card.y - cell(controller).y + 4)
  })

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
  const headerTypes = (controller: Controller, doc: MindMapDocument) => {
    const { groups, sheetHeaders } = getScene(controller, doc)
    return (groups ?? sheetHeaders)?.flatMap(({ entityType }) => entityType ?? [])
  }

  test('a later column edit wins over the Group menu and a view-wide style resets both', () => {
    const { doc, render } = setup({ kind: 'graph', layout: 'columns' })
    const explore = useExploreStore.getState()
    const style = () => getScene(render(), doc()).groups!.find((g) => g.entityType === TASK)?.itemStyle
    explore.setGroupItemStyle('type:' + TASK, 'grid')
    expect(style()).toBe('grid')
    explore.updateActiveViewSpec((spec) => updateGraphColumn(spec, TASK, { view: 'table', groupBy: null }))
    expect(style()).toBe('table')
    explore.setDefaultItemStyle('free')
    expect(style()).toBe('free')
    expect(getActiveView(useExploreStore.getState()).spec).toMatchObject({
      columns: { [TASK]: { groupBy: null } },
    })
  })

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

describe('Unified Group dragging, locking, Free opt-in, floating satellites, and Solo', () => {
  test('dragging a Group container saves per-view offset without mutating document and Tidy resets it', () => {
    const { doc, render } = setup(board)
    const beforeDoc = JSON.stringify(doc().nodes.map((n) => [n.id, n.x, n.y]))
    const c1 = render()
    const lane = getScene(c1, doc()).groups![0]
    const beforeX = lane.rect.x
    const nodeBefore = c1.placedNodes.find((n) => n.id === lane.nodeIds[0])!

    c1.onWorldDragStart(lane.id)
    c1.onWorldDragEnd(lane.id, { x: 180, y: -60 })

    const c2 = render()
    const movedLane = getScene(c2, doc()).groups!.find((g) => g.id === lane.id)!
    const nodeAfter = c2.placedNodes.find((n) => n.id === lane.nodeIds[0])!
    expect(movedLane.isDirty).toBe(true)
    expect(movedLane.rect.x - beforeX).toBe(180)
    expect(nodeAfter.x - nodeBefore.x).toBe(180)
    expect(nodeAfter.y - nodeBefore.y).toBe(-60)
    expect(JSON.stringify(doc().nodes.map((n) => [n.id, n.x, n.y]))).toBe(beforeDoc)

    useExploreStore.getState().tidyGroup(lane.id)
    const c3 = render()
    const tidied = getScene(c3, doc()).groups!.find((g) => g.id === lane.id)!
    expect(tidied.isDirty).toBe(false)
    expect(tidied.rect.x).toBe(beforeX)
  })

  test('nodes inside List/Grid/Table Entity-Type groups stay locked, while Free style persists group-local offsets', () => {
    useExploreStore.getState().updateActiveViewSpec(() => ({ kind: 'graph', layout: 'columns' }))
    const { doc, render } = setup()
    const c1 = render()
    const before = c1.placedNodes.find((n) => n.id === 't1')!
    c1.onItemDragStart('t1')
    expect(c1.onItemMove('t1', before.x + 200, before.y + 100)).toBe(true)
    expect(c1.dragOverrides).toBeNull()
    c1.onItemDragEnd('t1', { x: before.x + 200, y: before.y + 100 }, { x: 0, y: 0 })

    // Opt into Free item style for TASK group
    useExploreStore.getState().setGroupItemStyle(`type:${TASK}`, 'free')
    const c2 = render()
    const freeStart = c2.placedNodes.find((n) => n.id === 't1')!
    c2.onItemDragStart('t1')
    c2.onItemMove('t1', freeStart.x + 90, freeStart.y + 45)
    c2.onItemDragEnd('t1', { x: freeStart.x + 90, y: freeStart.y + 45 }, { x: 0, y: 0 })

    const c3 = render()
    const freeMoved = c3.placedNodes.find((n) => n.id === 't1')!
    expect(freeMoved.x - freeStart.x).toBe(90)
    expect(freeMoved.y - freeStart.y).toBe(45)
    // Canonical document x/y remained untouched at 0,0!
    expect(doc().nodes.find((n) => n.id === 't1')).toMatchObject({ x: 0, y: 0 })
  })

  test('selecting a node in Board floats unshown connected satellites and clicking one walks in place', () => {
    const document = createDocument()
    document.edges = [
      { ...testEdge('p1', 't1'), label: 'OWNS' },
      { ...testEdge('t1', 'note'), label: 'DOCUMENTS' },
      { ...testEdge('t1', 't2'), label: 'BLOCKS' },
    ]
    const { run, render } = setup(board, document)
    run(ops.select(null))
    // With nothing selected, only TASK nodes are placed (no permanent neighbor rails)
    const initial = render()
    expect(initial.placedNodes.map((n) => n.id).sort()).toEqual(['t1', 't2', 't3'])

    // Selecting t1 floats p1 (incoming left) and note (outgoing right), without duplicating visible t2
    run(ops.selectNodes(['t1']))
    const selected = render()
    expect(selected.satelliteMetaById.get('p1')).toEqual({
      role: 'incoming',
      verb: 'OWNS',
    })
    expect(selected.satelliteMetaById.get('note')).toEqual({
      role: 'outgoing',
      verb: 'DOCUMENTS',
    })
    expect(selected.satelliteMetaById.has('t2')).toBe(false)
    const t1Node = selected.placedNodes.find((n) => n.id === 't1')!
    const p1Node = selected.placedNodes.find((n) => n.id === 'p1')!
    const noteNode = selected.placedNodes.find((n) => n.id === 'note')!
    expect(p1Node.x).toBeLessThan(t1Node.x)
    expect(noteNode.x).toBeGreaterThan(t1Node.x)

    // Clicking satellite p1 walks in place
    expect(selected.onWalkSatellite('p1')).toBe(true)
    const walked = render()
    expect(walked.satelliteMetaById.get('p1')?.role).toBe('walked')
    expect(useExploreStore.getState().walkAnchor?.originNodeId).toBe('t1')

    // Deselecting dismisses satellites
    run(ops.select(null))
    const cleared = render()
    expect(cleared.satelliteIds.size).toBe(0)
  })

  test('Solo dims non-member nodes without altering selection', () => {
    const { doc, render } = setup(board)
    const c1 = render()
    const openGroup = getScene(c1, doc()).groups!.find((g) => g.label === 'Open')!
    useExploreStore.getState().setSoloGroupId(openGroup.id)
    const c2 = render()
    expect(c2.dimmedIds?.has('t1')).toBe(false)
    expect(c2.dimmedIds?.has('t2')).toBe(true)
    expect(c2.dimmedIds?.has('t3')).toBe(true)
  })
})
