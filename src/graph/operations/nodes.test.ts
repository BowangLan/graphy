import { expect, test } from 'vitest'
import { makeTestGraph, testEdge, testNode } from '../testing'
import { addNode, moveNode, setAppearance, setData } from './nodes'
import { selectNodes } from './selection'

const threeNodes = () =>
  makeTestGraph({
    nodes: [testNode('a'), testNode('b', 300), testNode('c', 600)],
  })

test('addNode adds the node and edge, and edits the node', () => {
  const graph = makeTestGraph({ nodes: [testNode('a')] })
  const { document, selection, editing } = graph.run(
    addNode(testNode('b'), testEdge('a', 'b')),
  )
  expect(document.nodes.map(({ id }) => id)).toEqual(['a', 'b'])
  expect(document.edges).toEqual([testEdge('a', 'b')])
  expect(selection).toEqual({ kind: 'nodes', ids: ['b'] })
  expect(editing).toEqual({ id: 'b', original: { text: 'b' } })
})

test('moveNode moves the whole selection by the same distance', () => {
  const graph = threeNodes()
  graph.run(selectNodes(['a', 'b']), moveNode('a', 10, 20))
  expect(graph.node('a')).toMatchObject({ x: 10, y: 20 })
  expect(graph.node('b')).toMatchObject({ x: 310, y: 20 })
  expect(graph.node('c')).toMatchObject({ x: 600, y: 0 })
})

test('moveNode moves only an unselected node', () => {
  const graph = threeNodes()
  graph.run(selectNodes(['a', 'b']), moveNode('c', 0, 50))
  expect(graph.node('a')).toMatchObject({ x: 0, y: 0 })
  expect(graph.node('c')).toMatchObject({ x: 0, y: 50 })
})

test('moveNode is a no-op when the position is unchanged', () => {
  const graph = threeNodes()
  const before = graph.state
  expect(graph.run(moveNode('b', 300, 0))).toBe(before)
})

test('setData changes one node, even in a group', () => {
  const graph = threeNodes()
  graph.run(selectNodes(['a', 'b']), setData('a', { text: 'new' }))
  expect(graph.node('a').data).toEqual({ text: 'new' })
  expect(graph.node('b').data).toEqual({ text: 'b' })
})

test('setAppearance changes the whole selection and keeps other settings', () => {
  const graph = threeNodes()
  graph.run(selectNodes(['a', 'b']), setAppearance('b', { color: 'red' }))
  expect(graph.node('a').appearance).toEqual({
    colorMode: 'none',
    color: 'red',
    icon: 'text',
  })
  expect(graph.node('b').appearance.color).toBe('red')
  expect(graph.node('c').appearance.color).toBe('blue')
})

test.each([
  ['moveNode', moveNode('x', 0, 0)],
  ['setData', setData('x', { text: '' })],
  ['setAppearance', setAppearance('x', {})],
])('%s fails for a missing node', (_, operation) => {
  expect(threeNodes().fail(operation)).toMatchObject({
    _tag: 'NodeNotFound',
    id: 'x',
  })
})
