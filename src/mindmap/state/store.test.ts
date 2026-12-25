import { expect, test, vi } from 'vitest'
import * as ops from '../../graph/operations'
import { testNode } from '../../graph/testing'
import { createMindMapStore } from './store'

const makeStore = () =>
  createMindMapStore(
    { nodes: [testNode('a')], edges: [] },
    () => undefined,
    () => ({ nodeColor: null, edgeType: 'curve' }),
  )

test('run applies an operation and notifies subscribers', () => {
  const store = makeStore()
  const listener = vi.fn()
  store.subscribe(listener)
  expect(store.getState().run(ops.moveNode('a', 5, 5))).toBe(true)
  expect(store.getState().graph.document.nodes[0].x).toBe(5)
  expect(listener).toHaveBeenCalledOnce()
})

test.each([
  ['fails', ops.moveNode('missing', 0, 0)],
  ['changes nothing', ops.stopEditing('a')],
])('run leaves the store alone when an operation %s', (_, operation) => {
  const store = makeStore()
  const before = store.getState()
  const listener = vi.fn()
  store.subscribe(listener)
  expect(before.run(operation)).toBe(false)
  expect(store.getState()).toBe(before)
  expect(listener).not.toHaveBeenCalled()
})
