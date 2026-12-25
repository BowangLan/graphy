import { expect, test } from 'vitest'
import { boundsOf, center, intersects } from '../geometry'
import { getNodeRect } from '../layout'
import { LAYOUT_TYPES } from '../layouts'
import type { EntityTypeConfig, MindMapNode } from '../model'
import { createNode } from '../node-types'
import { GRAPH_PRESETS } from '../presets'
import { makeTestGraph, testEdge, testNode } from '../testing'
import { arrange } from './arrange'

const entityTypes: EntityTypeConfig[] = (['person', 'company'] as const).map(
  (name) => ({
    type: `entity:${name}`,
    label: name,
    icon: 'database',
    color: 'blue',
    colorMode: 'left',
  }),
)
const heights = { p1: 200, c1: 60 }

const mixedGraph = () =>
  makeTestGraph({
    entityTypes,
    nodes: [
      testNode('t1', 40, 700),
      createNode('c1', 'entity:company', { x: 900, y: 10 }),
      createNode('p1', 'entity:person', { x: -300, y: 50 }),
      createNode('c2', 'entity:company', { x: 5, y: 5 }),
      createNode('p2', 'entity:person', { x: 0, y: 0 }),
    ],
    edges: [testEdge('t1', 'c1')],
    heights,
  })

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

test('columns gives each type its own column, in the order of the types', () => {
  const graph = mixedGraph()
  graph.run(arrange('columns'))
  const [p1, p2, c1, c2, t1] = ['p1', 'p2', 'c1', 'c2', 't1'].map(graph.node)
  expect(p1.x).toBeCloseTo(p2.x)
  expect(c1.x).toBeCloseTo(c2.x)
  expect(p1.x).toBeLessThan(c1.x)
  expect(c1.x).toBeLessThan(t1.x)
  expect(p2.y).toBeGreaterThan(p1.y + heights.p1)
})

test('columns stacks nodes closely', () => {
  const graph = mixedGraph()
  graph.run(arrange('columns'))
  const gap = graph.node('p2').y - (graph.node('p1').y + heights.p1)
  expect(gap).toBeGreaterThan(0)
  expect(gap).toBeLessThan(36)
})

test('cloud fills a round area, from the middle out', () => {
  const nodes = Array.from({ length: 60 }, (_, i) => testNode(`n${i}`))
  const { document } = makeTestGraph({ nodes }).run(arrange('cloud'))
  const rects = rectsOf(document.nodes)
  const { width, height } = boundsOf(rects)
  expect(width / height).toBeGreaterThan(0.75)
  expect(width / height).toBeLessThan(1.35)

  // A ring would leave the middle empty.
  const middle = center(rects[0])
  const nearby = rects.filter((rect) => {
    const { x, y } = center(rect)
    return Math.hypot(x - middle.x, y - middle.y) < width / 4
  })
  expect(nearby.length).toBeGreaterThan(8)
})

test.each(LAYOUT_TYPES)('%s ignores that a selected entity is expanded', (type) => {
  const createDocument = GRAPH_PRESETS[0].createDocument
  const { nodes } = createDocument()
  const collapsed = makeTestGraph(createDocument()).run(arrange(type))
  const expanded = makeTestGraph({
    ...createDocument(),
    heights: { [nodes[0].id]: 140 },
  }).run(arrange(type))
  expect(expanded.document.nodes).toEqual(collapsed.document.nodes)
})

test.each(LAYOUT_TYPES)('%s keeps the map centered, and only moves it', (type) => {
  const graph = mixedGraph()
  const before = graph.state
  const after = graph.run(arrange(type))
  const middle = center(boundsOf(rectsOf(before.document.nodes, heights)))
  const next = center(boundsOf(rectsOf(after.document.nodes, heights)))
  expect(next.x).toBeCloseTo(middle.x)
  expect(next.y).toBeCloseTo(middle.y)
  expect(after.document.edges).toBe(before.document.edges)
  expect(after.selection).toBe(before.selection)
  expect(after.document.nodes.map(({ id }) => id)).toEqual(
    before.document.nodes.map(({ id }) => id),
  )
  expectNoOverlap(rectsOf(after.document.nodes, heights))
})

test.each(LAYOUT_TYPES)('%s changes nothing the second time', (type) => {
  const graph = mixedGraph()
  const arranged = graph.run(arrange(type))
  expect(graph.run(arrange(type))).toBe(arranged)
})

test.each(LAYOUT_TYPES)('%s handles an empty map and a single node', (type) => {
  const empty = makeTestGraph()
  const before = empty.state
  expect(empty.run(arrange(type))).toBe(before)

  const single = makeTestGraph({ nodes: [testNode('a', 30, 40)] })
  single.run(arrange(type))
  expect(single.node('a')).toMatchObject({ x: 30, y: 40 })
})

test.each(
  GRAPH_PRESETS.flatMap(({ id, createDocument }) =>
    LAYOUT_TYPES.map((type) => [type, id, createDocument] as const),
  ),
)('%s overlaps nothing in the %s preset', (type, _, createDocument) => {
  const { document } = makeTestGraph(createDocument()).run(arrange(type))
  expectNoOverlap(rectsOf(document.nodes))
})
