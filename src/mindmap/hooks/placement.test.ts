import { act } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Camera } from '../../canvas/camera'
import type { CanvasHandle } from '../../canvas/types'
import type { EntityNodeType, MindMapDocument } from '../../graph/model'
import * as ops from '../../graph/operations'
import { createCrmNetworkDocument } from '../../graph/presets/crm-network'
import { testEdge, testNode } from '../../graph/testing'
import {
  createDefaultSheetConfig,
  GRAPH_VIEW_ID,
  updateGraphColumn,
  useExploreStore,
  type GraphLayout,
  type InspectionMode,
  type RibbonExploreMode,
  type ViewConfig,
} from '../state/explore'
import { useSettings } from '../state/settings'
import { createTestStore, mountHook } from './testing'
import { useExploreController, type Placement } from './use-explore-controller'
import { useLayoutShift } from './use-layout-shift'

const DEAL: EntityNodeType = 'entity:deal'
const COMPANY: EntityNodeType = 'entity:company'
const PERSON: EntityNodeType = 'entity:person'
const PRODUCT: EntityNodeType = 'entity:product'

const explore = () => useExploreStore.getState()

beforeEach(() => {
  explore().resetExplore()
  useSettings.setState({ focusBehavior: 'highlight', snapToGrid: false })
})

function mount(document: MindMapDocument = createCrmNetworkDocument()) {
  // Uneven positions, so rounding or a restored copy would show.
  document.nodes = document.nodes.map((node, i) => ({
    ...node,
    x: node.x + i * 0.1,
    y: node.y - i / 3,
  }))
  const store = createTestStore(document)
  store.getState().run(ops.select(null))
  let camera: Camera = { x: 1, y: 2, zoom: 1 }
  const handle = {
    getCamera: () => camera,
    glideTo: vi.fn((next: Camera) => (camera = next)),
    fit: vi.fn(() => (camera = { x: -999, y: 0, zoom: 0.5 })),
    reveal: vi.fn(),
    requestDraw() {},
    // Taller than the default, so layouts by measured heights differ too.
    getItemSize: () => ({ width: 264, height: 120 }),
  }
  const canvasRef = { current: handle as unknown as CanvasHandle }
  const heightOf = () => 88
  const placementRef = { current: null as Placement | null }
  const hook = mountHook(store, () => ({
    controller: useExploreController({
      canvasRef,
      heightOf,
      placementRef,
      ghostSlotRef: { current: null },
      onRevealNode() {},
    }),
    shift: useLayoutShift({ canvasRef, heightOf, placementRef }),
  }))
  const controller = () => hook.result.current.controller
  const source = () => store.getState().sourceDocument
  return {
    store,
    handle,
    placementRef,
    flushFrames: hook.flushFrames,
    controller,
    shift: () => hook.result.current.shift,
    canonical: () => JSON.stringify(source().nodes.map(({ id, x, y }) => [id, x, y])),
    source,
    /** Where the canvas has every node on it. */
    placed: () =>
      new Map(controller().placedNodes.map(({ id, x, y }) => [id, { x, y }])),
    scene: () =>
      controller().buildWorldChromeScene({
        ...store.getState().graph.document,
        nodes: [...controller().placedNodes],
      }),
  }
}

const createView = (spec: ViewConfig) =>
  explore().createView({ name: 'Test', spec })
const board: ViewConfig = { kind: 'board', entityType: DEAL, propertyKey: 'stage' }
const table: ViewConfig = { kind: 'sheet', config: createDefaultSheetConfig(DEAL) }
const matrix: ViewConfig = {
  kind: 'matrix',
  mode: 'card-grid',
  entityType: DEAL,
  colKey: 'stage',
  rowKey: 'Company.segment',
}
const relationMatrix: ViewConfig = {
  kind: 'matrix',
  mode: 'relation-matrix',
  rowType: COMPANY,
  colType: DEAL,
}
const showColumns = () =>
  explore().updateActiveViewSpec(() => ({ kind: 'graph', layout: 'columns' }))
const gravity: InspectionMode = {
  kind: 'gravity',
  query: 'type:Deal stage=Negotiation',
  hopDepth: 1,
  direction: 'both',
  pinnedIds: new Set(),
  excludedIds: new Set(),
}
const compare: InspectionMode = {
  kind: 'compare',
  nodeIds: ['deal-renewal', 'deal-kestrel-eu'],
  depth: 1,
}
const trace: RibbonExploreMode = {
  kind: 'ribbon',
  mode: 'trace',
  seedIds: ['deal-renewal'],
  direction: 'both',
  maxHops: 1,
  directed: true,
  activePathIndex: 0,
  showAllPaths: true,
  extraNodeIds: new Set(),
  isUnrolled: false,
}

describe('views and inspections never move nodes on the map', () => {
  test('a round trip through all of them leaves positions byte-identical', () => {
    const { store, canonical, source, placed, controller, flushFrames } = mount()
    const before = canonical()
    const nodes = source().nodes
    const freeform = placed()

    const steps: [string, () => void][] = [
      ['Columns', showColumns],
      ['Board', () => createView(board)],
      ['Table', () => createView(table)],
      ['Timeline', () => createView({ ...board, kind: 'timeline' })],
      ['Matrix', () => createView(matrix)],
      ['relationship Matrix', () => createView(relationMatrix)],
      ['Gravity', () => explore().setInspection(gravity)],
      ['Compare', () => explore().setInspection(compare)],
      ['Corral', () => explore().setInspection({ kind: 'corral', tab: 'broken' })],
      ['Trace', () => explore().setInspection(trace)],
      ['Unroll', () => explore().setInspection({ ...trace, isUnrolled: true })],
      ['Unfold', () => {
        explore().clearInspection()
        explore().selectView(GRAPH_VIEW_ID)
        explore().setUnfoldedNode('deal-renewal')
      }],
      ['Focus', () => {
        explore().setUnfoldedNode(null)
        useSettings.setState({ focusBehavior: 'relayout' })
        store.getState().run(ops.selectNodes(['deal-renewal']))
      }],
    ]
    let last = JSON.stringify([...freeform])
    for (const [name, step] of steps) {
      act(step)
      flushFrames()
      expect(canonical(), name).toBe(before)
      // Not just the same values: nothing wrote to the nodes at all.
      expect(source().nodes, name).toBe(nodes)
      const shown = JSON.stringify([...placed()])
      if (name !== 'Trace') expect(shown, name).not.toBe(last)
      last = shown
    }

    act(() => {
      store.getState().run(ops.select(null))
      explore().updateActiveViewSpec(() => ({ kind: 'graph' }))
    })
    expect(controller().isFreeform).toBe(true)
    expect(placed()).toEqual(freeform)
    expect(canonical()).toBe(before)
  })

  test('dragging on a Board only shows the drag, and the card goes back', () => {
    const { store, controller, canonical, placed } = mount()
    act(() => void createView(board))
    act(() => void store.getState().run(ops.selectNodes(['deal-renewal'])))
    const before = canonical()
    const slots = placed()
    const { x, y } = slots.get('deal-renewal')!
    const items = controller().canvasItems

    act(() => controller().onItemDragStart('deal-renewal'))
    act(() => {
      expect(controller().onItemMove('deal-renewal', x + 30, y - 9000)).toBe(true)
    })
    const dragged = { x: x + 30, y: y - 9000 }
    expect(controller().dragOverrides?.get('deal-renewal')).toEqual(dragged)
    expect(placed().get('deal-renewal')).toEqual(dragged)
    // The canvas eases items between slots, so the drag stays out of them.
    expect(controller().canvasItems).toBe(items)
    expect(canonical()).toBe(before)

    const nowhere = { x: x + 30, y: y - 9000 }
    act(() => controller().onItemDragEnd('deal-renewal', nowhere, nowhere))
    expect(controller().dragOverrides).toBeNull()
    expect(placed()).toEqual(slots)
    expect(canonical()).toBe(before)
  })

  test('freeform drags stay direct, and commit once beside an unfolded card', () => {
    const { store, controller, source } = mount()
    act(() => controller().onItemDragStart('deal-renewal'))
    expect(controller().onItemMove('deal-renewal', 5, 6)).toBe(false)
    act(() => controller().onItemDragEnd('deal-renewal', { x: 0, y: 0 }, { x: 0, y: 0 }))

    act(() => {
      explore().setUnfoldedNode('deal-renewal')
      store.getState().run(ops.selectNodes(['loc-sf']))
    })
    const nodes = source().nodes
    act(() => controller().onItemDragStart('loc-sf'))
    act(() => void controller().onItemMove('loc-sf', -5000, 40))
    expect(source().nodes).toBe(nodes)
    act(() => controller().onItemDragEnd('loc-sf', { x: 0, y: 0 }, { x: 0, y: 0 }))
    for (const [i, node] of source().nodes.entries()) {
      if (node.id === 'loc-sf') expect(node).toMatchObject({ x: -5000, y: 40 })
      else expect(node).toBe(nodes[i])
    }
  })

  test('only applying an arrangement moves nodes', () => {
    const { shift, canonical, placed, handle, flushFrames } = mount()
    const before = canonical()
    const freeform = placed()
    act(() => shift().previewArrange('cloud'))
    flushFrames()
    const preview = placed()
    expect(preview).not.toEqual(freeform)
    expect(canonical()).toBe(before)
    act(() => shift().cancelArrangePreview())
    expect(placed()).toEqual(freeform)
    expect(handle.glideTo).toHaveBeenLastCalledWith({ x: 1, y: 2, zoom: 1 })

    act(() => shift().previewArrange('cloud'))
    act(() => shift().applyArrangePreview())
    expect(canonical()).not.toBe(before)
    expect([...placed().keys()]).toEqual([...freeform.keys()])
  })
})

describe('the layout of a Graph view', () => {
  const setLayout = (layout: GraphLayout) =>
    act(() =>
      explore().updateActiveViewSpec((spec) =>
        spec.kind === 'graph' ? { ...spec, layout } : spec,
      ),
    )

  test('switches between Freeform, Columns and Cloud, framing each', () => {
    const { controller, canonical, placed, handle, flushFrames } = mount()
    flushFrames()
    const before = canonical()
    const freeform = placed()
    expect(handle.fit).not.toHaveBeenCalled()

    setLayout('columns')
    flushFrames()
    const columns = placed()
    expect(columns).not.toEqual(freeform)
    expect(handle.fit).toHaveBeenCalledTimes(1)

    setLayout('cloud')
    flushFrames()
    const cloud = placed()
    expect(cloud).not.toEqual(freeform)
    expect(cloud).not.toEqual(columns)
    expect(cloud.size).toBe(freeform.size)
    expect(controller().isFreeform).toBe(false)
    expect(handle.fit).toHaveBeenCalledTimes(2)

    setLayout('freeform')
    flushFrames()
    expect(placed()).toEqual(freeform)
    expect(controller().isFreeform).toBe(true)
    expect(handle.fit).toHaveBeenCalledTimes(3)
    expect(canonical()).toBe(before)
  })

  test('Freeform stays freeform with columns or groupings set up', () => {
    const document = createCrmNetworkDocument()
    document.entityTypes!.find(({ type }) => type === DEAL)!.defaultGroupBy =
      'stage'
    const { controller, placed, source } = mount(document)
    expect(controller().isFreeform).toBe(false)
    act(() =>
      explore().updateActiveViewSpec((spec) =>
        updateGraphColumn(spec, DEAL, { view: 'table' }),
      ),
    )
    setLayout('freeform')
    expect(controller().isFreeform).toBe(true)
    for (const { id, x, y } of source().nodes) {
      expect(placed().get(id)).toEqual({ x, y })
    }
  })

  test('nodes can be dragged after applying a Cloud over a Cloud layout', () => {
    const { controller, shift } = mount()
    setLayout('cloud')
    act(() => shift().previewArrange('cloud'))
    act(() => shift().applyArrangePreview())
    expect(controller().isFreeform).toBe(true)
  })

  test('a Cloud leaves out hidden types', () => {
    const { placed, store } = mount()
    setLayout('cloud')
    act(() => explore().toggleHiddenType(DEAL))
    const deals = store
      .getState()
      .graph.document.nodes.filter(({ type }) => type === DEAL)
    expect(deals.some(({ id }) => placed().has(id))).toBe(false)
  })
})

describe('in-place inspections keep the view under them', () => {
  test.each([
    ['Columns', showColumns],
    ['Board', () => void createView(board)],
    ['Table', () => void createView(table)],
  ])('a folded Trace over %s keeps its layout and headers', (_, open) => {
    const { controller, placed, scene, handle, flushFrames } = mount()
    act(open)
    flushFrames()
    const positions = placed()
    const { sheetHeaders, axisGeometry } = scene()
    expect(sheetHeaders ?? axisGeometry).toBeTruthy()
    const items = controller().canvasItems
    handle.fit.mockClear()

    act(() => explore().setInspection(trace))
    flushFrames()
    expect(placed()).toEqual(positions)
    expect(scene().sheetHeaders).toEqual(sheetHeaders)
    expect(scene().axisGeometry).toEqual(axisGeometry)
    expect(controller().canvasItems.map(({ id }) => id)).toEqual(
      items.map(({ id }) => id),
    )
    expect(handle.fit).not.toHaveBeenCalled()

    // The rest are dimmed rather than moved or hidden.
    const dimmed = controller().dimmedIds!
    expect(dimmed.has('deal-renewal')).toBe(false)
    expect(dimmed.size).toBeGreaterThan(0)

    act(() => explore().clearInspection())
    expect(placed()).toEqual(positions)
    expect(controller().dimmedIds).toBeUndefined()
  })

  test('sorting a Table under a folded Trace keeps the Trace open', () => {
    const { controller } = mount()
    act(() => void createView(table))
    act(() => explore().setInspection(trace))
    controller().hitRegistryRef.current.findWorldAt = () =>
      ({ kind: 'sheet-sort', entityType: DEAL, key: 'arr' }) as never
    act(() => void controller().onScreenClick({ x: 0, y: 0 }, { x: 0, y: 0 }, false))
    expect(explore().activeInspection).toBe(trace)
    expect(controller().layoutMode).toMatchObject({ kind: 'sheet', sortKey: 'arr' })
  })

  test('a lens dims without moving anything', () => {
    const { controller, placed } = mount()
    act(showColumns)
    const positions = placed()
    act(() => explore().setActiveLens('hubs'))
    expect(placed()).toEqual(positions)
    expect(controller().dimmedIds?.size).toBeGreaterThan(0)
  })
})

describe('layouts that replace the view', () => {
  test('leave out nodes that are not part of them, and count them', () => {
    const { store, controller, placed } = mount()
    const total = store.getState().graph.document.nodes.length
    expect(explore().stageCount).toBeNull()
    act(() => explore().setInspection(gravity))
    const shown = placed().size
    expect(shown).toBeLessThan(total)
    expect(explore().stageCount).toEqual({ shown, total })
    expect(controller().visibleNodeIds?.size).toBe(shown)
    expect(controller().dimmedIds).toBeUndefined()
    act(() => explore().clearInspection())
    expect(explore().stageCount).toBeNull()
    expect(placed().size).toBe(total)
  })

  test('unfolding a card in one makes room without hiding or resetting it', () => {
    const { placed, scene } = mount()
    act(() => void createView(board))
    const slots = placed()
    const { axisGeometry } = scene()
    act(() => explore().setUnfoldedNode('deal-renewal'))
    const parted = placed()
    expect([...parted.keys()]).toEqual([...slots.keys()])
    expect(parted.get('deal-renewal')).toEqual(slots.get('deal-renewal'))
    expect(parted).not.toEqual(slots)
    expect(scene().axisGeometry).toEqual(axisGeometry)
  })

  test('closing one brings the camera back', () => {
    const { handle, flushFrames } = mount()
    act(() => explore().setInspection(gravity))
    flushFrames()
    expect(handle.fit).toHaveBeenCalledOnce()
    act(() => explore().clearInspection())
    flushFrames()
    expect(handle.fit).toHaveBeenCalledOnce()
    expect(handle.glideTo).toHaveBeenLastCalledWith({ x: 1, y: 2, zoom: 1 })
  })
})

describe('filters apply before layouts', () => {
  test('hiding a type updates Matrix counts and totals', () => {
    const { scene, placed, store } = mount()
    act(() => void createView(relationMatrix))
    const doc = store.getState().graph.document
    const deals = doc.nodes.filter(({ type }) => type === DEAL)
    expect(scene().pivotGeometry!.cols).toHaveLength(deals.length)
    act(() => explore().toggleHiddenType(DEAL))
    expect(scene().pivotGeometry!.cols).toHaveLength(0)
    const typeOf = new Map(doc.nodes.map(({ id, type }) => [id, type]))
    expect([...placed().keys()].some((id) => typeOf.get(id) === DEAL)).toBe(false)
  })

  test('hiding a type drops its cards from Board floating satellites and scoped document', () => {
    const { scene, placed, store, controller } = mount()
    act(() => void createView(board))
    const nodes = store.getState().graph.document.nodes
    const deals = nodes.filter(({ type }) => type === DEAL)
    const products = nodes.filter(({ type }) => type === PRODUCT)
    // Permanent neighbor rails are removed: only Deals are placed until one is selected.
    expect(placed().size).toBe(deals.length)
    expect(products.some(({ id }) => placed().has(id))).toBe(false)

    act(() => explore().toggleHiddenType(PRODUCT))
    // The same as if the map never had them.
    const shown = placed()
    const lanes = scene().axisGeometry
    const { scopedDoc } = controller()
    act(() => {
      explore().toggleHiddenType(PRODUCT)
      store.getState().run(ops.loadDocument(scopedDoc))
    })
    expect(placed()).toEqual(shown)
    expect(scene().axisGeometry).toEqual(lanes)
  })

  test('hiding a type closes its Graph column and empties Table rollups through it', () => {
    const { scene, placed } = mount()
    // 1. In Graph Columns, hiding a type closes its group and preserves uniform gaps.
    act(showColumns)
    const groupGaps = () => {
      const groups = scene().groups ?? []
      return groups
        .slice(1)
        .map((g, i) => Math.round(g.rect.x - (groups[i].rect.x + groups[i].rect.width)))
    }
    const initialGroups = scene().groups!.length
    const [gap] = groupGaps()
    const beforeColumns = placed().size
    act(() => explore().toggleHiddenType(DEAL))
    expect(scene().groups).toHaveLength(initialGroups - 1)
    expect(new Set(groupGaps())).toEqual(new Set([gap]))
    expect(placed().size).toBeLessThan(beforeColumns)

    // 2. In a single-type Table, hiding a related type empties rollups through it.
    act(() => {
      createView({
        kind: 'sheet',
        config: createDefaultSheetConfig(PERSON, {
          rollups: [
            {
              id: 'deals',
              label: 'Deals',
              aggregation: 'count',
              hops: [{ direction: 'any', targetType: DEAL }],
            },
          ],
        }),
      })
    })
    const footer = () =>
      scene()
        .groups!.find(({ entityType }) => entityType === PERSON)!
        .footerCells!.find(({ key }) => key === 'deals')!.text
    expect(scene().groups).toHaveLength(1)
    expect(Number(footer())).toBeGreaterThan(0)
    act(() => explore().toggleHiddenType(DEAL))
    expect(Number(footer())).toBe(0)
  })

  test('hiding a relationship can hide the nodes it leaves unconnected', () => {
    const document: MindMapDocument = {
      nodes: [testNode('a'), testNode('b', 300), testNode('c', 600)],
      edges: [
        { ...testEdge('a', 'b'), label: 'x' },
        { ...testEdge('b', 'c'), label: 'y' },
      ],
    }
    const { controller, placed } = mount(document)
    act(() => {
      explore().toggleHiddenEdgeLabel('y')
      explore().setHideUnconnectedByFilter(true)
    })
    expect([...placed().keys()]).toEqual(['a', 'b'])
    expect(controller().scopedDoc.edges).toHaveLength(1)
    act(() => explore().revealNodesAcrossFilter(['c']))
    expect([...placed().keys()]).toEqual(['a', 'b', 'c'])
  })
})
