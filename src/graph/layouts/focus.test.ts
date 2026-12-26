import { expect, test } from 'vitest'
import { center, intersects } from '../geometry'
import { getNodeRect } from '../layout'
import type { EntityTypeConfig, MindMapDocument, MindMapNode } from '../model'
import { createNode } from '../node-types'
import { GRAPH_PRESETS } from '../presets'
import { placeNodes } from '../placement'
import { testEdge, testNode } from '../testing'
import { classifyNeighbors, computeAnchoredFocusPositions } from './focus'

const entityTypes: EntityTypeConfig[] = (
  ['person', 'company', 'deal'] as const
).map((name) => ({
  type: `entity:${name}`,
  label: name,
  icon: 'database',
  color: 'blue',
  colorMode: 'left',
}))

/** The nodes that focusing on `id` shows, where it shows them. */
function focusOn(document: MindMapDocument, id: string) {
  const positions = computeAnchoredFocusPositions(
    document,
    document.nodes.find((node) => node.id === id)!,
    (node) => getNodeRect(node, () => undefined),
  )
  const nodes = placeNodes(document.nodes, positions).filter((node) =>
    positions.has(node.id),
  )
  return { nodes, node: (key: string) => nodes.find((n) => n.id === key)! }
}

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
  const document: MindMapDocument = {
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
  }

  const beforeCenter = center(getNodeRect(document.nodes[0], () => undefined))
  const graph = focusOn(document, 'focus')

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

  expectNoOverlap(rectsOf(graph.nodes))
})

test('groups incoming and outgoing nodes vertically by entity type', () => {
  const document: MindMapDocument = {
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
  }

  const graph = focusOn(document, 'focus')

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

  expectNoOverlap(rectsOf(graph.nodes))
})

test('leaves out unrelated nodes and changes nothing in the map', () => {
  const document: MindMapDocument = {
    nodes: [
      testNode('focus', 120, 40),
      testNode('in1', -50, 300),
      testNode('out1', 420, -180),
      testNode('other', 999, -777),
    ],
    edges: [testEdge('in1', 'focus'), testEdge('focus', 'out1')],
  }
  const before = JSON.stringify(document)
  const { nodes } = focusOn(document, 'focus')
  expect(nodes.map(({ id }) => id)).toEqual(['focus', 'in1', 'out1'])
  expect(JSON.stringify(document)).toBe(before)
})

test('classifyNeighbors identifies all categories and focusIds', () => {
  const doc: MindMapDocument = {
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
  }

  const result = classifyNeighbors(doc, 'f')
  expect(result.incoming.map((n) => n.id)).toEqual(['in1'])
  expect(result.outgoing.map((n) => n.id)).toEqual(['out1'])
  expect(result.both.map((n) => n.id)).toEqual(['both1'])
  expect(result.others.map((n) => n.id)).toEqual(['other1'])
  expect([...result.focusIds].sort()).toEqual(['both1', 'f', 'in1', 'out1'])
})

test.each(
  GRAPH_PRESETS.filter(({ id }) => id !== 'blank').map(
    ({ id, createDocument }) => [id, createDocument] as const,
  ),
)('focusing overlaps nothing in the %s preset', (_, createDocument) => {
  const doc = createDocument()
  // Pick a well-connected node near the middle of the preset.
  const target = doc.nodes[Math.floor(doc.nodes.length / 2)]
  expectNoOverlap(rectsOf(focusOn(doc, target.id).nodes))
})
