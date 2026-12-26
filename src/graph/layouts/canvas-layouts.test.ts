import { describe, expect, test } from 'vitest'
import type { Rect, Size } from '../../geometry'
import { intersects } from '../geometry'
import { findNodeAt, getEndAnchor, getNodeRect } from '../layout'
import {
  computeAxisLayout,
  LANE_HEADER_H,
  LANE_PAD,
  computeCompareLayout,
  computeCorralLayout,
  computeGravityLayout,
  computePartWatersPositions,
  computePathRibbonPositions,
  computePivotMatrixLayout,
  computeSheetColumnsLayout,
} from './index'
import type { MindMapDocument, MindMapNode } from '../model'
import { getNodeSpec } from '../node-types'
import {
  batchSetProperty,
  connect,
  connectNodes,
  createEntityAndConnect,
  removeEntityProperty,
  reverseEdge,
  setEntityNotes,
  setEntityProperty,
} from '../operations'
import { createCrmNetworkDocument } from '../presets/crm-network'
import { createKnowledgeGraphDocument } from '../presets/knowledge-graph'
import { createSystemArchitectureDocument } from '../presets/system-architecture'
import { evaluateQuery, findAllSimplePaths, suggestRollupPaths } from '../queries'
import { makeTestGraph, testNode } from '../testing'

const defaultSizeOf = (node: MindMapNode): Size => getNodeSpec(node.type).size

function expectNoNodeOverlaps(
  doc: MindMapDocument,
  positions: ReadonlyMap<string, { x: number; y: number }>,
  widthOverride?: ReadonlyMap<string, number>,
) {
  // Layouts leave out the nodes they have no place for.
  const placed = doc.nodes.filter((node) => positions.has(node.id))
  expect(placed.length).toBeGreaterThan(1)
  const rects: Rect[] = placed.map((node) => {
    const pos = positions.get(node.id)!
    const size = defaultSizeOf(node)
    return {
      x: pos.x,
      y: pos.y,
      width: widthOverride?.get(node.id) ?? size.width,
      height: size.height,
    }
  })

  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      expect(intersects(rects[i], rects[j])).toBe(false)
    }
  }
}

describe('layout.ts dynamic widthOf & rowAnchorY', () => {
  test('getNodeRect, findNodeAt, and getEndAnchor respect widthOf and rowAnchorY', () => {
    const crm = createCrmNetworkDocument()
    const node = crm.nodes[crm.nodes.length - 1]
    const rect = getNodeRect(
      node,
      () => 120,
      (id) => (id === node.id ? 520 : undefined),
    )
    expect(rect.width).toBe(520)
    expect(rect.height).toBe(120)

    const hit = findNodeAt(
      crm.nodes,
      { x: node.x + 480, y: node.y + 60 },
      () => 120,
      (id) => (id === node.id ? 520 : undefined),
    )
    expect(hit?.id).toBe(node.id)

    const edge = crm.edges[0]
    const anchor = getEndAnchor(crm, edge.from, () => 120, {
      widthOf: () => 400,
      edgeId: edge.id,
      rowAnchorY: (_nodeId, edgeId) => (edgeId === edge.id ? 26 : undefined),
    })
    const fromNode = crm.nodes.find((n) => n.id === edge.from.nodeId)!
    expect(anchor).not.toBeNull()
    expect(anchor!.point.x).toBe(fromNode.x + 400)
    expect(anchor!.point.y).toBe(fromNode.y + 26)
  })
})

describe('spatial layouts', () => {
  test('computePartWatersPositions clears expandedRect without moving distant nodes', () => {
    const doc = createCrmNetworkDocument()
    const target = doc.nodes.find((n) => n.id === 'deal-renewal')!
    const expandedRect: Rect = {
      x: target.x,
      y: target.y,
      width: 460,
      height: 280,
    }
    const positions = computePartWatersPositions(
      doc,
      target.id,
      expandedRect,
      defaultSizeOf,
      28,
    )

    // Unfolded node stays fixed at its anchor
    expect(positions.get(target.id)).toEqual({ x: target.x, y: target.y })

    // No other node overlaps expandedRect (even with margin)
    for (const node of doc.nodes) {
      if (node.id === target.id) continue
      const pos = positions.get(node.id)!
      const size = defaultSizeOf(node)
      const rect: Rect = { ...pos, ...size }
      expect(intersects(rect, expandedRect)).toBe(false)
    }

    // Distant node in column 0 stays untouched
    const sf = doc.nodes.find((n) => n.id === 'loc-sf')!
    expect(positions.get('loc-sf')).toEqual({ x: sf.x, y: sf.y })
  })

  test('computePathRibbonPositions arranges Partner API Gateway -> Search Service paths left-to-right', () => {
    const sys = createSystemArchitectureDocument()
    const paths = findAllSimplePaths(sys, 'gw-partner', 'svc-search', {
      maxHops: 5,
      directed: false,
      maxPaths: 3,
    })
    const { positions, geometry } = computePathRibbonPositions(
      sys,
      paths,
      { x: 0, y: 0 },
      defaultSizeOf,
    )
    expect(geometry.columns.length).toBeGreaterThanOrEqual(4)
    expect(geometry.ribbonNodeIds.has('gw-partner')).toBe(true)
    expect(geometry.ribbonNodeIds.has('svc-search')).toBe(true)
    expect(positions.get('gw-partner')!.x).toBeLessThan(
      positions.get('svc-search')!.x,
    )
    expectNoNodeOverlaps(sys, positions)
  })

  test('computeAxisLayout orders timeline lanes chronologically without permanent rails and zero overlaps', () => {
    const kg = createKnowledgeGraphDocument()
    const { positions, geometry } = computeAxisLayout(
      kg,
      { entityType: 'entity:paper', propertyKey: 'year' },
      defaultSizeOf,
    )
    expect(geometry.isTimeline).toBe(true)
    expect(geometry.lanes.map((l) => l.label)).toEqual([
      '2017',
      '2018',
      '2019',
      '2020',
      '2021',
      '2022',
      '2023',
      '2024',
    ])
    const paperIds = new Set(
      kg.nodes.filter((n) => n.type === 'entity:paper').map((n) => n.id),
    )
    expect(new Set(positions.keys())).toEqual(paperIds)
    expectNoNodeOverlaps(kg, positions)
  })

  test('computeAxisLayout insets nodes equally on every side of a lane', () => {
    const sys = createSystemArchitectureDocument()
    const { positions, geometry } = computeAxisLayout(
      sys,
      { entityType: 'entity:service', propertyKey: 'runtime' },
      defaultSizeOf,
    )
    const nodeById = new Map(sys.nodes.map((node) => [node.id, node]))
    const bottomGaps = geometry.lanes.map(({ rect, nodeIds }) => {
      const rects = nodeIds.map((id) => ({
        ...positions.get(id)!,
        ...defaultSizeOf(nodeById.get(id)!),
      }))
      for (const node of rects) {
        expect(node.x - rect.x).toBe(LANE_PAD)
        expect(rect.x + rect.width - node.x - node.width).toBe(LANE_PAD)
      }
      expect(rects[0].y - rect.y - LANE_HEADER_H).toBe(LANE_PAD)
      const last = rects[rects.length - 1]
      return rect.y + rect.height - last.y - last.height
    })
    // Lanes share the height of the tallest, which fits its nodes exactly.
    expect(Math.min(...bottomGaps)).toBe(LANE_PAD)
  })

  test('computeGravityLayout frames matched nodes + hops and leaves out the rest', () => {
    const crm = createCrmNetworkDocument()
    const { matchedIds } = evaluateQuery(crm, 'type:Deal stage=Negotiation')
    const { positions, geometry } = computeGravityLayout(
      crm,
      {
        matchIds: matchedIds,
        hopDepth: 1,
        direction: 'both',
        queryLabel: 'Negotiation Deals',
      },
      defaultSizeOf,
    )
    expect(geometry.ringRects.length).toBe(2)
    expect(geometry.activeNodeIds.has('deal-renewal')).toBe(true)
    expect(geometry.rollupText).toBe('$1,035,000')
    expect(new Set(positions.keys())).toEqual(geometry.activeNodeIds)
    expect(positions.size).toBeLessThan(crm.nodes.length)
    expectNoNodeOverlaps(crm, positions)
  })

  test('computeCompareLayout separates shared and unique neighbors cleanly', () => {
    const kg = createKnowledgeGraphDocument()
    const { positions, geometry } = computeCompareLayout(
      kg,
      ['c-gnn', 'c-attention'],
      1,
      defaultSizeOf,
    )
    expect(geometry.sharedRect).not.toBeNull()
    expect(geometry.uniqueRects).toHaveLength(2)
    expect(geometry.compareKeys.some((k) => k.key === 'field' && k.allSame)).toBe(
      true,
    )
    expectNoNodeOverlaps(kg, positions)
  })

  test('computePivotMatrixLayout handles both card-grid and relation-matrix modes with no overlap', () => {
    const crm = createCrmNetworkDocument()
    const cardGrid = computePivotMatrixLayout(
      crm,
      {
        mode: 'card-grid',
        entityType: 'entity:deal',
        colKey: 'stage',
        rowKey: 'Company.segment',
      },
      defaultSizeOf,
    )
    expect(cardGrid.geometry.grandTotalText).toBe('$2,540,000')
    expect(cardGrid.geometry.cols).toHaveLength(5)
    expectNoNodeOverlaps(crm, cardGrid.positions)

    const sys = createSystemArchitectureDocument()
    const relMatrix = computePivotMatrixLayout(
      sys,
      {
        mode: 'relation-matrix',
        rowType: 'entity:service',
        colType: 'entity:database',
        maxHops: 1,
      },
      defaultSizeOf,
    )
    expect(relMatrix.geometry.cells.get('svc-orders::db-orders')?.isMutating).toBe(
      true,
    )
    expectNoNodeOverlaps(sys, relMatrix.positions)
  })

  test('computeCorralLayout supports missing, broken, and single-threaded tabs', () => {
    const crm = createCrmNetworkDocument()
    const product = crm.entityTypes!.find(t => t.type === 'entity:product')!
    product.attributes = product.attributes!.map(field => field.key === 'tier' ? { ...field, required: true } : field)
    const missing = computeCorralLayout(crm, 'missing', defaultSizeOf)
    expect(missing.geometry.missingNotchIds.has('prod-cloud')).toBe(true)
    expectNoNodeOverlaps(crm, missing.positions)

    const single = computeCorralLayout(crm, 'single-threaded', defaultSizeOf)
    expect(
      single.geometry.suggestedWires.some(
        (w) => w.fromId === 'p-liam' && w.toId === 'deal-kestrel-eu',
      ),
    ).toBe(true)
    expectNoNodeOverlaps(crm, single.positions)

    const sys = createSystemArchitectureDocument()
    const broken = computeCorralLayout(sys, 'broken', defaultSizeOf)
    expect(broken.geometry.activeIds.has('svc-notify')).toBe(true)
    expectNoNodeOverlaps(sys, broken.positions)
  })

  test('computeSheetColumnsLayout unfolds entity column with rollup footer and widths', () => {
    const crm = createCrmNetworkDocument()
    const rollups = suggestRollupPaths(crm, 'entity:location').filter(
      (s) => s.propertyKey === 'arr' && s.aggregation === 'sum',
    )
    const { positions, headers, sheetWidthByNodeId } = computeSheetColumnsLayout(
      crm,
      {
        unfoldedTypes: new Set(['entity:location']),
        rollupsByType: new Map([['entity:location', rollups.slice(0, 1)]]),
      },
      defaultSizeOf,
    )
    const locHeader = headers.find((h) => h.entityType === 'entity:location')!
    expect(locHeader.isUnfolded).toBe(true)
    expect(locHeader.columns?.some((c) => c.isRollup)).toBe(true)
    expect(locHeader.footerCells?.length).toBe(locHeader.columns?.length)
    expect(sheetWidthByNodeId.get('loc-london')).toBeGreaterThan(300)
    expectNoNodeOverlaps(crm, positions, sheetWidthByNodeId)
  })
})

describe('new atomic graph operations', () => {
  test('connect with label, connectNodes, and reverseEdge preserve output -> input invariant', () => {
    const graph = makeTestGraph({
      nodes: [testNode('a'), testNode('b', 300), testNode('c', 600)],
    })
    graph.run(
      connect(
        { nodeId: 'a', portId: 'right' },
        { nodeId: 'b', portId: 'left' },
        'LINKS_TO',
      ),
      connectNodes('b', 'c', 'DEPENDS_ON'),
    )
    expect(graph.state.document.edges[0].label).toBe('LINKS_TO')
    expect(graph.state.document.edges[1]).toMatchObject({
      from: { nodeId: 'b', portId: 'right' },
      to: { nodeId: 'c', portId: 'left' },
      label: 'DEPENDS_ON',
    })

    const edgeId = graph.state.document.edges[1].id
    graph.run(reverseEdge(edgeId))
    expect(graph.state.document.edges[1]).toMatchObject({
      id: edgeId,
      from: { nodeId: 'c', portId: 'right' },
      to: { nodeId: 'b', portId: 'left' },
      label: 'DEPENDS_ON',
    })
  })

  test('setEntityProperty, removeEntityProperty, batchSetProperty, setEntityNotes, and createEntityAndConnect', () => {
    const crm = createCrmNetworkDocument()
    const graph = makeTestGraph(crm)

    graph.run(setEntityProperty('deal-renewal', 'stage', 'Closed Won'))
    expect(
      (graph.node('deal-renewal').data as { properties: { key: string; value: string }[] })
        .properties,
    ).toContainEqual({ key: 'stage', value: 'Closed Won' })

    graph.run(setEntityProperty('deal-renewal', 'owner', 'Alex'))
    expect(
      (graph.node('deal-renewal').data as { properties: { key: string; value: string }[] })
        .properties,
    ).toContainEqual({ key: 'owner', value: 'Alex' })

    graph.run(removeEntityProperty('deal-renewal', 'owner'))
    expect(
      (graph.node('deal-renewal').data as { properties: { key: string; value: string }[] })
        .properties.some((p) => p.key === 'owner'),
    ).toBe(false)

    graph.run(batchSetProperty(['prod-cloud', 'prod-enterprise'], 'tier', 'Core'))
    for (const id of ['prod-cloud', 'prod-enterprise']) {
      expect(
        (graph.node(id).data as { properties: { key: string; value: string }[] })
          .properties,
      ).toContainEqual({ key: 'tier', value: 'Core' })
    }

    graph.run(setEntityNotes('deal-renewal', 'Executive signoff scheduled'))
    expect((graph.node('deal-renewal').data as { notes?: string }).notes).toBe(
      'Executive signoff scheduled',
    )

    graph.run(
      createEntityAndConnect('co-acme', 'in', {
        type: 'entity:person',
        label: 'Jordan Lee',
        properties: [{ key: 'role', value: 'CISO' }],
        edgeLabel: 'WORKS_AT',
      }),
    )
    const created = graph.state.document.nodes.find(
      (n) => n.id === 'new-1',
    )!
    expect(created.type).toBe('entity:person')
    expect(created.data).toEqual({
      label: 'Jordan Lee',
      properties: [{ key: 'role', value: 'CISO' }],
    })
    const createdEdge = graph.state.document.edges.find(
      (e) => e.from.nodeId === 'new-1' && e.to.nodeId === 'co-acme',
    )
    expect(createdEdge?.label).toBe('WORKS_AT')
  })
})
