import { expect, test } from 'vitest'
import { makeTestGraph, testEdge, testNode } from '../testing'
import { edit } from './editing'
import {
  deleteSelection,
  select,
  selectAll,
  selectInDirection,
  selectInRect,
  selectNodes,
  toggleNode,
} from './selection'

const nodesSelected = (...ids: string[]) => ({ kind: 'nodes', ids })

/** a → b → c, left to right. */
const chain = (heights = {}) =>
  makeTestGraph({
    nodes: [testNode('a'), testNode('b', 300), testNode('c', 600)],
    edges: [testEdge('a', 'b'), testEdge('b', 'c')],
    heights,
  })

test('select stops editing', () => {
  expect(chain().run(edit('a'), select(null))).toMatchObject({
    selection: null,
    editing: null,
  })
})

test('selectAll selects every node, or nothing in an empty map', () => {
  expect(chain().run(selectAll()).selection).toEqual(
    nodesSelected('a', 'b', 'c'),
  )
  expect(makeTestGraph().run(selectAll()).selection).toBeNull()
})

test('toggleNode adds and removes, down to an empty selection', () => {
  const graph = chain()
  expect(graph.run(toggleNode('c')).selection).toEqual(nodesSelected('a', 'c'))
  expect(graph.run(toggleNode('a')).selection).toEqual(nodesSelected('c'))
  expect(graph.run(toggleNode('c')).selection).toBeNull()
})

test('toggleNode replaces a selected edge', () => {
  const { selection } = chain().run(
    select({ kind: 'edge', id: 'a-b' }),
    toggleNode('c'),
  )
  expect(selection).toEqual(nodesSelected('c'))
})

test('selectInRect adds the nodes it touches to the base', () => {
  const rect = { x: 250, y: 0, width: 400, height: 10 }
  expect(chain().run(selectInRect(rect)).selection).toEqual(
    nodesSelected('b', 'c'),
  )
  expect(chain().run(selectInRect(rect, ['c', 'a'])).selection).toEqual(
    nodesSelected('c', 'a', 'b'),
  )
})

test('selectInRect uses rendered heights', () => {
  const below = { x: 0, y: 100, width: 10, height: 10 }
  expect(chain().run(selectInRect(below)).selection).toBeNull()
  expect(chain({ a: 120 }).run(selectInRect(below)).selection).toEqual(
    nodesSelected('a'),
  )
})

test('selectInDirection continues from the latest selected node', () => {
  const { selection } = chain().run(
    selectNodes(['c', 'b']),
    selectInDirection({ x: -1, y: 0 }),
  )
  expect(selection).toEqual(nodesSelected('a'))
})

test('selectInDirection changes nothing when no node is that way', () => {
  const graph = chain()
  const before = graph.state
  expect(graph.run(selectInDirection({ x: -1, y: 0 }))).toBe(before)
})

test('deleteSelection removes a node and its edges, then selects its parent', () => {
  const { document, selection } = chain().run(
    selectNodes(['b']),
    deleteSelection(),
  )
  expect(document.nodes.map(({ id }) => id)).toEqual(['a', 'c'])
  expect(document.edges).toEqual([])
  expect(selection).toEqual(nodesSelected('a'))
})

test('deleteSelection selects nothing after deleting several nodes', () => {
  const { document, selection } = chain().run(
    selectNodes(['b', 'c']),
    deleteSelection(),
  )
  expect(document.nodes.map(({ id }) => id)).toEqual(['a'])
  expect(selection).toBeNull()
})

test('deleteSelection removes only the edge when one is selected', () => {
  const { document } = chain().run(
    select({ kind: 'edge', id: 'a-b' }),
    deleteSelection(),
  )
  expect(document.nodes).toHaveLength(3)
  expect(document.edges).toEqual([testEdge('b', 'c')])
})

test('deleteSelection changes nothing without a selection', () => {
  const graph = chain()
  const before = graph.run(select(null))
  expect(graph.run(deleteSelection())).toBe(before)
})
