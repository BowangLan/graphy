import { expect, test } from 'vitest'
import { boundsOf, center, intersects } from '../geometry'
import { getNodeRect } from '../layout'
import { classifyNeighbors } from '../layouts/focus'
import type { EntityTypeConfig, MindMapNode } from '../model'
import { createNode } from '../node-types'
import { GRAPH_PRESETS } from '../presets'
import { makeTestGraph, testEdge, testNode } from '../testing'
import { focusNode, restorePositions } from './focus'

const entityTypes: EntityTypeConfig[] = (
  ['person', 'company', 'deal'] as const
).map((name) => ({
  type: `entity:${name}`,
  label: name,
  icon: 'database',
  color: 'blue',
  colorMode: 'left',
}))

const rectsOf = (
  nodes: readonly MindMapNode[],
  known: Record<string, number> = {},
) => nodes.map((node) => getNodeRect(node, (id) => known[id]))

const expectNoOverlap = (rects: ReturnType<typeof rectsOf>) => {
  rects.forEach((rect, index) => {
    for (const other of rects.slice(index + 1)) {
      expect(intersects(rect, other)).toBe(false)
    }
  })
}

test('places incoming left, outgoing right, and bidirectional above and below', () => {
  const graph = makeTestGraph({
    entityTypes,
    nodes: [
      createNode('focus', 'entity:company', { x: 100, y: 200 }),
      createNode('in1', 'entity:person', { x: 0, y: 0 }),
      createNode('out1', 'entity:deal', { x: 0, y: 0 }),
      createNode('both1', 'entity:person', { x: 0, y: 0 }),
      createNode('both2', 'entity:deal', { x: 0, y: 0 }),
    ],
    edges: [
      testEdge('in1', 'focus'),
      testEdge('focus', 'out1'),
      testEdge('both1', 'focus'),
      testEdge('focus', 'both1'),
      testEdge('both2', 'focus'),
      testEdge('focus', 'both2'),
    ],
  })

  const beforeCenter = center(getNodeRect(graph.node('focus'), () => undefined))
  graph.run(focusNode('focus'))

  const focus = graph.node('focus')
  const in1 = graph.node('in1')
  const out1 = graph.node('out1')
  const both1 = graph.node('both1')
  const both2 = graph.node('both2')

  // Focused node stays anchored at its center.
  const afterCenter = center(getNodeRect(focus, () => undefined))
  expect(afterCenter.x).toBeCloseTo(beforeCenter.x)
  expect(afterCenter.y).toBeCloseTo(beforeCenter.y)

  // Incoming on the left, outgoing on the right.
  expect(in1.x).toBeLessThan(focus.x)
  expect(out1.x).toBeGreaterThan(focus.x)

  // Bidirectional nodes split between top and bottom.
  expect(both1.y).toBeLessThan(focus.y)
  expect(both2.y).toBeGreaterThan(focus.y)

  expectNoOverlap(rectsOf(graph.state.document.nodes))
})

test('groups incoming and outgoing nodes vertically by entity type', () => {
  const graph = makeTestGraph({
    entityTypes,
    nodes: [
      createNode('focus', 'entity:company', { x: 0, y: 0 }),
      createNode('in-deal', 'entity:deal', { x: 0, y: 0 }),
      createNode('in-person-1', 'entity:person', { x: 0, y: 0 }),
      createNode('in-text', 'text', { x: 0, y: 0 }),
      createNode('in-person-2', 'entity:person', { x: 0, y: 0 }),
      createNode('out-deal', 'entity:deal', { x: 0, y: 0 }),
      createNode('out-person', 'entity:person', { x: 0, y: 0 }),
    ],
    edges: [
      testEdge('in-deal', 'focus'),
      testEdge('in-person-1', 'focus'),
      testEdge('in-text', 'focus'),
      testEdge('in-person-2', 'focus'),
      testEdge('focus', 'out-deal'),
      testEdge('focus', 'out-person'),
    ],
  })

  graph.run(focusNode('focus'))

  const inP1 = graph.node('in-person-1')
  const inP2 = graph.node('in-person-2')
  const inDeal = graph.node('in-deal')
  const inText = graph.node('in-text')
  const outPerson = graph.node('out-person')
  const outDeal = graph.node('out-deal')

  // Incoming column shares the same right edge and is ordered person -> deal -> text.
  const rightEdge = (node: MindMapNode) => {
    const rect = getNodeRect(node, () => undefined)
    return rect.x + rect.width
  }
  expect(rightEdge(inP1)).toBeCloseTo(rightEdge(inP2))
  expect(rightEdge(inP2)).toBeCloseTo(rightEdge(inDeal))
  expect(rightEdge(inDeal)).toBeCloseTo(rightEdge(inText))
  expect(inP1.y).toBeLessThan(inP2.y)
  expect(inP2.y).toBeLessThan(inDeal.y)
  expect(inDeal.y).toBeLessThan(inText.y)

  // Gap between entity type groups is larger than gap within a group.
  const withinGroupGap = inP2.y - inP1.y
  const betweenGroupGap = inDeal.y - inP2.y
  expect(betweenGroupGap).toBeGreaterThan(withinGroupGap)

  // Outgoing column is also ordered by entity type (person -> deal).
  expect(outPerson.x).toBeCloseTo(outDeal.x)
  expect(outPerson.y).toBeLessThan(outDeal.y)

  expectNoOverlap(rectsOf(graph.state.document.nodes))
})

test('scatters unrelated nodes outside the focus cluster when scatterOthers is true', () => {
  const others = Array.from({ length: 12 }, (_, i) => testNode(`other-${i}`, 0, 0))
  const graph = makeTestGraph({
    nodes: [testNode('focus', 0, 0), testNode('in1', 0, 0), testNode('out1', 0, 0), ...others],
    edges: [testEdge('in1', 'focus'), testEdge('focus', 'out1')],
  })

  graph.run(focusNode('focus', { scatterOthers: true }))

  const clusterBounds = boundsOf(
    rectsOf([graph.node('focus'), graph.node('in1'), graph.node('out1')]),
  )
  for (const other of others) {
    const rect = getNodeRect(graph.node(other.id), () => undefined)
    expect(intersects(rect, clusterBounds)).toBe(false)
  }
  expectNoOverlap(rectsOf(graph.state.document.nodes))
})

test('leaves unrelated nodes untouched when scatterOthers is false', () => {
  const graph = makeTestGraph({
    nodes: [
      testNode('focus', 0, 0),
      testNode('in1', 0, 0),
      testNode('other', 999, -777),
    ],
    edges: [testEdge('in1', 'focus')],
  })

  graph.run(focusNode('focus', { scatterOthers: false }))
  expect(graph.node('other')).toMatchObject({ x: 999, y: -777 })
})

test('focusNode is idempotent and fails with NodeNotFound for missing id', () => {
  const graph = makeTestGraph({
    nodes: [testNode('a', 0, 0), testNode('b', 0, 0), testNode('c', 0, 0)],
    edges: [testEdge('a', 'b')],
  })

  const first = graph.run(focusNode('a'))
  expect(graph.run(focusNode('a'))).toBe(first)
  expect(graph.fail(focusNode('missing'))._tag).toBe('NodeNotFound')
})

test('classifyNeighbors identifies all categories and focusIds', () => {
  const doc = makeTestGraph({
    nodes: [
      testNode('f'),
      testNode('in1'),
      testNode('out1'),
      testNode('both1'),
      testNode('other1'),
    ],
    edges: [
      testEdge('in1', 'f'),
      testEdge('f', 'out1'),
      testEdge('both1', 'f'),
      testEdge('f', 'both1'),
    ],
  }).state.document

  const result = classifyNeighbors(doc, 'f')
  expect(result.incoming.map((n) => n.id)).toEqual(['in1'])
  expect(result.outgoing.map((n) => n.id)).toEqual(['out1'])
  expect(result.both.map((n) => n.id)).toEqual(['both1'])
  expect(result.others.map((n) => n.id)).toEqual(['other1'])
  expect([...result.focusIds].sort()).toEqual(['both1', 'f', 'in1', 'out1'])
})

test('restorePositions returns nodes to their pre-focus coordinates', () => {
  const graph = makeTestGraph({
    nodes: [
      testNode('focus', 120, 40),
      testNode('in1', -50, 300),
      testNode('out1', 420, -180),
      testNode('other', 700, 500),
    ],
    edges: [testEdge('in1', 'focus'), testEdge('focus', 'out1')],
  })

  const saved = new Map(
    graph.state.document.nodes.map((node) => [node.id, { x: node.x, y: node.y }]),
  )
  graph.run(focusNode('focus', { scatterOthers: true }))
  const restored = graph.run(restorePositions(saved))

  expect(graph.node('focus')).toMatchObject({ x: 120, y: 40 })
  expect(graph.node('in1')).toMatchObject({ x: -50, y: 300 })
  expect(graph.node('out1')).toMatchObject({ x: 420, y: -180 })
  expect(graph.node('other')).toMatchObject({ x: 700, y: 500 })
  // Restoring again is a no-op.
  expect(graph.run(restorePositions(saved))).toBe(restored)
})

test.each(
  GRAPH_PRESETS.filter(({ id }) => id !== 'blank').map(
    ({ id, createDocument }) => [id, createDocument] as const,
  ),
)('focusNode overlaps nothing in the %s preset', (_, createDocument) => {
  const doc = createDocument()
  const graph = makeTestGraph(doc)
  // Pick a well-connected node near the middle of the preset.
  const target = doc.nodes[Math.floor(doc.nodes.length / 2)]
  const { document } = graph.run(focusNode(target.id, { scatterOthers: true }))
  expectNoOverlap(rectsOf(document.nodes))
})
