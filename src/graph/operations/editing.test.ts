import { expect, test } from 'vitest'
import { makeTestGraph, testNode } from '../testing'
import { cancelEditing, edit, stopEditing } from './editing'
import { setData } from './nodes'

const twoNodes = () =>
  makeTestGraph({ nodes: [testNode('a'), testNode('b', 300)] })

test('edit selects the node', () => {
  const { selection, editing } = twoNodes().run(edit('b'))
  expect(selection).toEqual({ kind: 'nodes', ids: ['b'] })
  expect(editing?.id).toBe('b')
})

test('stopEditing keeps changes', () => {
  const graph = twoNodes()
  graph.run(edit('a'), setData('a', { text: 'new' }), stopEditing('a'))
  expect(graph.node('a').data).toEqual({ text: 'new' })
  expect(graph.state.editing).toBeNull()
})

test('cancelEditing restores the data from before, even after a repeated edit', () => {
  const graph = twoNodes()
  graph.run(
    edit('a'),
    setData('a', { text: 'new' }),
    edit('a'),
    cancelEditing('a'),
  )
  expect(graph.node('a').data).toEqual({ text: 'a' })
  expect(graph.state.editing).toBeNull()
})

test.each([
  ['stopEditing', stopEditing('a')],
  ['cancelEditing', cancelEditing('a')],
])('%s does nothing while another node is edited', (_, operation) => {
  const graph = twoNodes()
  const before = graph.run(edit('b'))
  expect(graph.run(operation)).toBe(before)
})

test('edit fails for a missing node', () => {
  expect(twoNodes().fail(edit('x'))).toMatchObject({ _tag: 'NodeNotFound' })
})
