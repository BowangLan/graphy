import { beforeEach, expect, test, vi } from 'vitest'
import * as ops from '../../graph/operations'
import { getSelectedNodeIds } from '../../graph/state'
import { testEdge, testNode } from '../../graph/testing'
import { findScrollSpyGroupId } from '../explore/group-rail'
import { useExploreStore, type GroupSummary } from '../state/explore'
import { createTestStore, renderHookOnce } from './testing'
import { useMindMapKeyboard } from './use-mind-map-keyboard'

beforeEach(() => {
  useExploreStore.getState().resetExplore()
})

/** a → b → c, with b selected. */
function setup(
  visibleNodeIds: ReadonlySet<string> | null = null,
  extra?: {
    onFocusGroup?: (group: GroupSummary) => void
    onFitAllGroups?: () => void
  },
) {
  const store = createTestStore({
    nodes: [testNode('a'), testNode('b', 300), testNode('c', 600)],
    edges: [testEdge('a', 'b'), testEdge('b', 'c')],
  })
  store.getState().run(ops.selectNodes(['b']))
  const { onKeyDown } = renderHookOnce(store, () =>
    useMindMapKeyboard({
      visibleNodeIds,
      cancelConnection: () => false,
      revealSelection() {},
      onOpenHelp() {},
      onOpenSettings() {},
      onCompare() {},
      onUnrollRibbon() {},
      onExpandHops() {},
      onFocusGroup: extra?.onFocusGroup,
      onFitAllGroups: extra?.onFitAllGroups,
    }),
  )
  const press = (init: Partial<KeyboardEvent>) => {
    const preventDefault = vi.fn()
    onKeyDown({ ...init, preventDefault } as unknown as KeyboardEvent)
    return preventDefault
  }
  const selected = () => getSelectedNodeIds(store.getState().graph.selection)
  return { press, selected }
}

test.each([{ ctrlKey: true }, { metaKey: true }])(
  'select all leaves hidden nodes out with %o',
  (modifier) => {
    const some = setup(new Set(['a', 'c']))
    expect(some.press({ key: 'a', ...modifier })).toHaveBeenCalled()
    expect(some.selected()).toEqual(['a', 'c'])

    const all = setup()
    all.press({ key: 'a', ...modifier })
    expect(all.selected()).toEqual(['a', 'b', 'c'])
  },
)

test('Alt+Arrow follows edges, and stops the browser going back at a dead end', () => {
  const { press, selected } = setup()
  press({ key: 'ArrowRight', altKey: true })
  expect(selected()).toEqual(['c'])
  press({ key: 'ArrowLeft', altKey: true })
  press({ key: 'ArrowLeft', altKey: true })
  expect(selected()).toEqual(['a'])
  expect(press({ key: 'ArrowLeft', altKey: true })).toHaveBeenCalled()
  expect(selected()).toEqual(['a'])
})

test('Alt+Arrow skips hidden neighbors', () => {
  const { press, selected } = setup(new Set(['a', 'b']))
  press({ key: 'ArrowRight', altKey: true })
  expect(selected()).toEqual(['b'])
})

test('other Alt chords do nothing', () => {
  const { press, selected } = setup()
  for (const key of ['Escape', 'Delete', '?', 'ArrowUp', 'p']) {
    expect(press({ key, altKey: true })).not.toHaveBeenCalled()
  }
  expect(selected()).toEqual(['b'])
})

test('Group navigation shortcuts (, . 1-9 0 G) and Esc exiting Solo before clearing selection', () => {
  const groups: GroupSummary[] = [
    {
      id: 'g1',
      label: 'First',
      count: 2,
      rect: { x: 0, y: 0, width: 300, height: 400 },
      nodeIds: ['a'],
      isDirty: false,
    },
    {
      id: 'g2',
      label: 'Second',
      count: 3,
      rect: { x: 340, y: 0, width: 300, height: 400 },
      nodeIds: ['b', 'c'],
      isDirty: false,
    },
  ]
  useExploreStore.getState().setStageGroups(groups)
  const onFocusGroup = vi.fn()
  const onFitAllGroups = vi.fn()
  const { press, selected } = setup(null, { onFocusGroup, onFitAllGroups })

  // G toggles rail
  expect(useExploreStore.getState().groupRailOpen).toBe(true)
  press({ key: 'g' })
  expect(useExploreStore.getState().groupRailOpen).toBe(false)

  // . advances to First, then Second, leaving selection untouched
  press({ key: '.' })
  expect(onFocusGroup).toHaveBeenLastCalledWith(groups[0])
  press({ key: '.' })
  expect(onFocusGroup).toHaveBeenLastCalledWith(groups[1])
  press({ key: ',' })
  expect(onFocusGroup).toHaveBeenLastCalledWith(groups[0])
  expect(selected()).toEqual(['b'])

  // 2 jumps to Second; 0 fits all
  press({ key: '2' })
  expect(onFocusGroup).toHaveBeenLastCalledWith(groups[1])
  press({ key: '0' })
  expect(onFitAllGroups).toHaveBeenCalledOnce()

  // Esc exits Solo first, keeping selection intact; second Esc clears selection
  useExploreStore.getState().setSoloGroupId('g1')
  press({ key: 'Escape' })
  expect(useExploreStore.getState().soloGroupId).toBeNull()
  expect(selected()).toEqual(['b'])
  press({ key: 'Escape' })
  expect(selected()).toEqual([])

  // Passive scroll-spy highlights centered group or null when all fit
  expect(
    findScrollSpyGroupId(groups, { x: -340, y: 0, zoom: 1 }, { width: 320, height: 400 }),
  ).toBe('g2')
  expect(
    findScrollSpyGroupId(groups, { x: 0, y: 0, zoom: 1 }, { width: 1200, height: 800 }),
  ).toBeNull()
})
