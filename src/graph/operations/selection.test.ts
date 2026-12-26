import { expect, test } from 'vitest'
import { makeTestGraph, testEdge, testNode } from '../testing'
import { getFocusedNodeId } from '../state'
import { edit } from './editing'
import { addChild } from './growth'
import {
  clickSelect,
  deleteSelection,
  moveSelectionTo,
  select,
  selectAll,
  selectInDirection,
  selectInRect,
  selectNodes,
  toggleFocus,
  toggleNode,
} from './selection'

const nodesSelected = (...ids: string[]) => ({ kind: 'nodes', ids })
const boxSelected = (...ids: string[]) => ({
  ...nodesSelected(...ids),
  boxed: true,
})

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

test('clickSelect selects a node or edge when nothing is selected', () => {
  const edge = { kind: 'edge', id: 'a-b' } as const
  const graph = chain()
  graph.run(select(null))
  expect(graph.run(clickSelect(edge)).selection).toEqual(edge)
  expect(graph.run(clickSelect(edge)).selection).toEqual(edge)
  graph.run(select(null))
  const { selection } = graph.run(clickSelect({ kind: 'nodes', ids: ['b'] }))
  expect(selection).toEqual(nodesSelected('b'))
})

test.each([
  ['another node', { kind: 'nodes', ids: ['c'] }],
  ['an edge', { kind: 'edge', id: 'a-b' }],
  ['empty canvas', null],
] as const)('clickSelect on %s only clears the selection', (_, target) => {
  const graph = chain()
  graph.run(selectNodes(['a', 'b']))
  expect(graph.run(clickSelect(target)).selection).toBeNull()
})

test('clickSelect clears a selected edge when clicking elsewhere', () => {
  const graph = chain()
  graph.run(select({ kind: 'edge', id: 'a-b' }))
  const other = clickSelect({ kind: 'edge', id: 'b-c' })
  expect(graph.run(other).selection).toBeNull()
  graph.run(select({ kind: 'edge', id: 'a-b' }))
  const node = clickSelect({ kind: 'nodes', ids: ['a'] })
  expect(graph.run(node).selection).toBeNull()
})

test('clickSelect on a node in the group selects only that node', () => {
  const { selection } = chain().run(
    selectNodes(['a', 'b']),
    clickSelect({ kind: 'nodes', ids: ['b'] }),
  )
  expect(selection).toEqual(nodesSelected('b'))
})

test('selectAll selects every node, or nothing in an empty map', () => {
  expect(chain().run(selectAll()).selection).toEqual(
    nodesSelected('a', 'b', 'c'),
  )
  expect(makeTestGraph().run(selectAll()).selection).toBeNull()
})

test('selectAll leaves hidden nodes out, so deleting afterwards spares them', () => {
  const graph = chain()
  const visible = new Set(['a', 'c'])
  expect(graph.run(selectAll(visible)).selection).toEqual(
    nodesSelected('a', 'c'),
  )
  const { document } = graph.run(deleteSelection())
  expect(document.nodes.map(({ id }) => id)).toEqual(['b'])
})

test('selectAll selects every node for null, and nothing when all are hidden', () => {
  const graph = chain()
  for (const visible of [null, undefined]) {
    expect(graph.run(selectAll(visible)).selection).toEqual(
      nodesSelected('a', 'b', 'c'),
    )
  }
  expect(graph.run(selectAll(new Set())).selection).toBeNull()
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
    boxSelected('b', 'c'),
  )
  expect(chain().run(selectInRect(rect, ['c', 'a'])).selection).toEqual(
    boxSelected('c', 'a', 'b'),
  )
})

test('selectInRect never focuses a node, but clicking it afterwards does', () => {
  const onlyB = { x: 310, y: 0, width: 10, height: 10 }
  const nothing = { x: 0, y: -900, width: 1, height: 1 }
  const graph = chain()
  expect(getFocusedNodeId(graph.run(selectInRect(onlyB)).selection, true)).toBeNull()
  // Extending with an empty box keeps it unfocused.
  const { selection } = graph.run(selectInRect(nothing, ['b']))
  expect(selection).toEqual(boxSelected('b'))
  expect(getFocusedNodeId(graph.run(selectNodes(['b'])).selection, true)).toBe('b')
})

test('selectInRect keeps a focused node focused until the box adds another', () => {
  const nothing = { x: 0, y: -900, width: 1, height: 1 }
  const onlyB = { x: 310, y: 0, width: 10, height: 10 }
  const graph = chain()
  graph.run(selectNodes(['a']))
  const empty = graph.run(selectInRect(nothing, ['a']))
  expect(getFocusedNodeId(empty.selection, true)).toBe('a')
  graph.run(selectInRect(onlyB, ['a']))
  const shrunk = graph.run(selectInRect(nothing, ['a']))
  expect(getFocusedNodeId(shrunk.selection, true)).toBeNull()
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

test('toggleFocus focuses a single node without focus on select, and back', () => {
  const graph = chain()
  graph.run(selectNodes(['b']))
  expect(getFocusedNodeId(graph.state.selection, false)).toBeNull()
  graph.run(toggleFocus())
  expect(getFocusedNodeId(graph.state.selection, false)).toBe('b')
  graph.run(toggleFocus())
  expect(graph.state.selection).toEqual(nodesSelected('b'))
})

test('toggleFocus needs exactly one node', () => {
  const graph = chain()
  const several = graph.run(selectAll())
  expect(graph.run(toggleFocus())).toBe(several)
  const none = graph.run(select(null))
  expect(graph.run(toggleFocus())).toBe(none)
})

test.each([
  ['clicking it again', moveSelectionTo('a')],
  ['an arrow key', selectInDirection({ x: 1, y: 0 })],
  ['editing', edit('a')],
  ['adding a child', addChild('a')],
])('focus is kept by %s', (_, operation) => {
  const graph = chain()
  graph.run(selectNodes(['a']), toggleFocus(), operation)
  expect(getFocusedNodeId(graph.state.selection, false)).not.toBeNull()
})

test.each([
  ['selecting another node', selectNodes(['b'])],
  ['adding to the selection', toggleNode('b')],
  ['deselecting', select(null)],
])('focus ends by %s', (_, operation) => {
  const graph = chain()
  graph.run(selectNodes(['a']), toggleFocus(), operation)
  expect(getFocusedNodeId(graph.state.selection, false)).toBeNull()
})
