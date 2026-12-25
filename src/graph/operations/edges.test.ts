import { expect, test } from 'vitest'
import { makeTestGraph, testEdge, testNode } from '../testing'
import { connect, connectAt } from './edges'

const from = { nodeId: 'a', portId: 'right' }
const to = { nodeId: 'b', portId: 'left' }
const nodes = [testNode('a'), testNode('b', 300)]

test('connect adds an edge with a new ID', () => {
  const { document } = makeTestGraph({ nodes }).run(connect(from, to))
  expect(document.edges).toEqual([{ id: 'new-1', type: 'curve', from, to }])
})

test('connect rejects a second edge in either direction', () => {
  const graph = makeTestGraph({ nodes, edges: [testEdge('a', 'b')] })
  const error = { _tag: 'ConnectionRejected', reason: 'already-connected' }
  expect(graph.fail(connect(from, to))).toMatchObject(error)
  expect(graph.fail(connect(to, from))).toMatchObject(error)
})

test('connect rejects an edge to the same node', () => {
  const error = makeTestGraph({ nodes }).fail(
    connect(from, { nodeId: 'a', portId: 'left' }),
  )
  expect(error).toMatchObject({
    _tag: 'ConnectionRejected',
    reason: 'same-node',
  })
})

test('connect fails if either node is missing', () => {
  const graph = makeTestGraph({ nodes })
  const missing = { nodeId: 'x', portId: 'left' }
  const error = { _tag: 'NodeNotFound', id: 'x' }
  expect(graph.fail(connect(from, missing))).toMatchObject(error)
  expect(graph.fail(connect(missing, to))).toMatchObject(error)
})

test.each([
  ['left', 310],
  ['right', 490],
])('connectAt uses the %s port when it is nearest', (portId, x) => {
  const { document } = makeTestGraph({ nodes }).run(
    connectAt(from, 'b', { x, y: 23 }),
  )
  expect(document.edges[0].to).toEqual({ nodeId: 'b', portId })
})
