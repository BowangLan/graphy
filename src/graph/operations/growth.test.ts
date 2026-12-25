import { expect, test } from 'vitest'
import { makeTestGraph, testEdge, testNode } from '../testing'
import { addAtPort, addChild, addConnectedNode, addNodeAt, addSibling } from './growth'

// Text nodes are 200 × 36. Children go 80 out, and nodes keep a gap of 16.

test('addNodeAt centers an unconnected node and edits it', () => {
  const graph = makeTestGraph()
  graph.run(addNodeAt({ x: 100, y: 18 }))
  expect(graph.node('new-1')).toMatchObject({ x: 0, y: 0 })
  expect(graph.state.document.edges).toEqual([])
  expect(graph.state.editing?.id).toBe('new-1')
})

test('addChild connects from the output to the input', () => {
  const graph = makeTestGraph({ nodes: [testNode('a')] })
  graph.run(addChild('a'))
  expect(graph.node('new-1')).toMatchObject({ x: 280, y: 0 })
  expect(graph.state.document.edges).toEqual([
    { ...testEdge('a', 'new-1'), id: 'new-2' },
  ])
})

test('addChild always grows to the right', () => {
  const graph = makeTestGraph({ nodes: [testNode('a')] })
  graph.run(addChild('a'), addChild('new-1'))
  expect(graph.node('new-3').x).toBe(560)
})

test('addAtPort on an input adds a parent to the left', () => {
  const graph = makeTestGraph({ nodes: [testNode('a')] })
  graph.run(addAtPort('a', 'left'))
  expect(graph.node('new-1').x).toBe(-280)
  expect(graph.state.document.edges).toEqual([
    { ...testEdge('new-1', 'a'), id: 'new-2' },
  ])
})

test('addChild lines up with the rendered height of its parent', () => {
  const graph = makeTestGraph({ nodes: [testNode('a')], heights: { a: 136 } })
  graph.run(addChild('a'))
  expect(graph.node('new-1').y).toBe(50)
})

test('addChild moves down past other nodes', () => {
  const graph = makeTestGraph({
    nodes: [testNode('a'), testNode('b', 280)],
    heights: { b: 100 },
  })
  graph.run(addChild('a'))
  expect(graph.node('new-1')).toMatchObject({ x: 280, y: 116 })
})

test('addConnectedNode puts the facing port at the point, even on a node', () => {
  const graph = makeTestGraph({ nodes: [testNode('a'), testNode('b', 300)] })
  graph.run(addConnectedNode({ nodeId: 'a', portId: 'right' }, { x: 300, y: 18 }))
  expect(graph.node('new-1')).toMatchObject({ x: 300, y: 0 })
})

test('addSibling goes below, under the same parent', () => {
  const graph = makeTestGraph({
    nodes: [testNode('a'), testNode('b', 280)],
    edges: [testEdge('a', 'b')],
  })
  graph.run(addSibling('b'))
  expect(graph.node('new-1')).toMatchObject({ x: 280, y: 52 })
  expect(graph.state.document.edges[1].from.nodeId).toBe('a')
})

test('addSibling uses the oldest edge when there are several parents', () => {
  const graph = makeTestGraph({
    nodes: [testNode('a'), testNode('b', 0, 200), testNode('c', 280)],
    edges: [testEdge('b', 'c'), testEdge('a', 'c')],
  })
  graph.run(addSibling('c'))
  expect(graph.state.document.edges[2].from.nodeId).toBe('b')
})

test('addSibling of a root adds another root below', () => {
  const graph = makeTestGraph({ nodes: [testNode('a')] })
  graph.run(addSibling('a'))
  expect(graph.node('new-1')).toMatchObject({ x: 0, y: 52 })
  expect(graph.state.document.edges).toEqual([])
})

test('adding to a missing node or port fails', () => {
  const graph = makeTestGraph({ nodes: [testNode('a')] })
  const missingNode = { _tag: 'NodeNotFound', id: 'x' }
  expect(graph.fail(addChild('x'))).toMatchObject(missingNode)
  expect(graph.fail(addSibling('x'))).toMatchObject(missingNode)
  expect(graph.fail(addAtPort('a', 'top'))).toMatchObject({
    _tag: 'PortNotFound',
    nodeId: 'a',
    portId: 'top',
  })
})

test('new nodes and edges use the defaults', () => {
  const graph = makeTestGraph({
    nodes: [testNode('a')],
    defaults: { nodeColor: 'green', edgeType: 'straight' },
  })
  graph.run(addChild('a'), addSibling('a'), addNodeAt({ x: 0, y: 500 }))
  const [, ...added] = graph.state.document.nodes
  expect(added).toHaveLength(3)
  for (const { appearance } of added) {
    expect(appearance).toMatchObject({ colorMode: 'left', color: 'green' })
  }
  expect(graph.state.document.edges[0].type).toBe('straight')
})
