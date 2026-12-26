import { expect, test } from 'vitest'
import { separateStack } from './layouts/columns'
import type { MindMapDocument } from './model'
import { placeBesideNeighbor, placeNodes, scopeDocument } from './placement'
import { testEdge, testNode } from './testing'

const nodes = [testNode('a'), testNode('b', 300), testNode('c', 600)]
const at = (id: string, x: number, y = 0) => new Map([[id, { x, y }]])

test('placeNodes keeps the source nodes and their identities', () => {
  expect(placeNodes(nodes)).toBe(nodes)
  expect(placeNodes(nodes, null, new Map())).toBe(nodes)

  const before = JSON.stringify(nodes)
  const placed = placeNodes(nodes, at('b', 5))
  expect(placed.map(({ x }) => x)).toEqual([0, 5, 600])
  expect(placed[0]).toBe(nodes[0])
  expect(JSON.stringify(nodes)).toBe(before)

  // The canvas renders an item again when its object changes.
  expect(placeNodes(nodes, at('b', 5))[1]).toBe(placed[1])
  expect(placeNodes(nodes, at('b', 6))[1]).not.toBe(placed[1])
  expect(placeNodes(nodes, at('b', 300))[1]).toBe(nodes[1])
})

test('later layers win, per node', () => {
  const placed = placeNodes(
    nodes,
    new Map([...at('a', 1), ...at('b', 1)]),
    at('b', 2),
    null,
  )
  expect(placed.map(({ x }) => x)).toEqual([1, 2, 600])
})

test('placeBesideNeighbor keeps the distance to a neighbor that is shown', () => {
  const document: MindMapDocument = { nodes, edges: [testEdge('a', 'b')] }
  expect(placeBesideNeighbor(document, nodes[1], at('a', 1000, 50))).toEqual({
    x: 1300,
    y: 50,
  })
  expect(placeBesideNeighbor(document, nodes[2], at('a', 1000))).toEqual({
    x: 600,
    y: 0,
  })
})

test('scopeDocument drops filtered nodes with their edges', () => {
  const document: MindMapDocument = {
    nodes,
    edges: [
      { ...testEdge('a', 'b'), label: 'x' },
      { ...testEdge('b', 'c'), label: 'y' },
    ],
  }
  const none = {
    hiddenTypes: new Set<never>(),
    hiddenEdgeLabels: new Set<string>(),
    hideUnconnected: false,
    revealedIds: new Set<string>(),
  }
  const ids = (scope: Partial<Parameters<typeof scopeDocument>[1]>) => {
    const scoped = scopeDocument(document, { ...none, ...scope })
    return [scoped.nodes.map(({ id }) => id), scoped.edges.map(({ id }) => id)]
  }
  expect(scopeDocument(document, none)).toBe(document)
  expect(ids({ hiddenTypes: new Set(['text']) })).toEqual([[], []])
  expect(
    ids({ hiddenTypes: new Set(['text']), revealedIds: new Set(['a', 'b']) }),
  ).toEqual([['a', 'b'], ['a-b']])
  const hiddenEdgeLabels = new Set(['y'])
  expect(ids({ hiddenEdgeLabels })).toEqual([['a', 'b', 'c'], ['a-b']])
  expect(ids({ hiddenEdgeLabels, hideUnconnected: true })).toEqual([
    ['a', 'b'],
    ['a-b'],
  ])
})

test('separateStack only moves cards that overlap one above them', () => {
  const stack = [
    testNode('top', 0, 0),
    testNode('covered', 0, 50),
    testNode('next', 0, 130),
    testNode('far', 0, 900),
    testNode('elsewhere', 7, 50),
  ]
  const positions = separateStack(stack, () => ({ width: 200, height: 100 }))
  expect(positions).toEqual(
    new Map([
      ['covered', { x: 0, y: 120 }],
      ['next', { x: 0, y: 240 }],
    ]),
  )
})
