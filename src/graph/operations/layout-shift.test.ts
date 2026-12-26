import { expect, test } from 'vitest'
import { makeTestGraph, testEdge, testNode } from '../testing'
import { applyNodePositions, setNodePositions, shiftLayout } from './layout-shift'

test('shiftLayout dispatches arrange and positions', () => {
  const graph = makeTestGraph({
    nodes: [testNode('a', 0, 0), testNode('b', 0, 0), testNode('c', 0, 0)],
    edges: [testEdge('a', 'b')],
  })

  graph.run(shiftLayout({ kind: 'arrange', layout: 'columns' }))
  expect(graph.node('b').y).toBeGreaterThan(graph.node('a').y)

  graph.run(
    shiftLayout({
      kind: 'positions',
      positions: new Map([['c', { x: 420, y: -80 }]]),
    }),
  )
  expect(graph.node('c')).toMatchObject({ x: 420, y: -80 })
})

test('applyNodePositions skips negligible moves and keeps untouched node identity', () => {
  const graph = makeTestGraph({
    nodes: [testNode('a', 10, 20), testNode('b', 30, 40)],
  })
  const before = graph.state

  // Sub-threshold move returns exact same state.
  expect(
    applyNodePositions(before, new Map([['a', { x: 10.001, y: 20.001 }]])),
  ).toBe(before)

  // Moving only 'a' keeps 'b' as the exact same object reference.
  const after = graph.run(
    setNodePositions(new Map([['a', { x: 100, y: 200 }]])),
  )
  expect(after.document.nodes[0]).toMatchObject({ x: 100, y: 200 })
  expect(after.document.nodes[1]).toBe(before.document.nodes[1])
})
