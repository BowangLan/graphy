import { beforeEach, expect, test, vi } from 'vitest'
import * as ops from '../../graph/operations'
import { getSelectedNodeIds } from '../../graph/state'
import { testEdge, testNode } from '../../graph/testing'
import { useExploreStore } from '../state/explore'
import { createTestStore, renderHookOnce } from './testing'
import { useMindMapKeyboard } from './use-mind-map-keyboard'

beforeEach(() => {
  useExploreStore.getState().resetExplore()
})

/** a → b → c, with b selected. */
function setup(visibleNodeIds: ReadonlySet<string> | null = null) {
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
