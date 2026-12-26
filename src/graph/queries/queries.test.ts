import { describe, expect, test } from 'vitest'
import { createCrmNetworkDocument } from '../presets/crm-network'
import { createKnowledgeGraphDocument } from '../presets/knowledge-graph'
import { createSystemArchitectureDocument } from '../presets/system-architecture'
import {
  computeCardGridData,
  computeDegrees,
  computeHygieneReport,
  computeRelationMatrixData,
  computeSchemaTriples,
  evaluateQuery,
  evaluateRollup,
  findAllSimplePaths,
  findSharedNeighbors,
  findShortestPath,
  formatAggValue,
  getEdgeVerbCounts,
  getEntityProperty,
  getMultiHopNeighborhood,
  getNodeDisplayLabel,
  getTopologyLensMatches,
  getTypePropertyStats,
  parsePropertyNumber,
  parseQuery,
  predictNextPatterns,
  suggestRollupPaths,
  traceDirectional,
  type RollupSpec,
} from './index'

describe('properties query engine', () => {
  test('parsePropertyNumber accurately parses currencies, suffixes, latency, percents, and rejects text', () => {
    expect(parsePropertyNumber('$240,000')).toBe(240000)
    expect(parsePropertyNumber('2,400')).toBe(2400)
    expect(parsePropertyNumber('4.2M')).toBe(4_200_000)
    expect(parsePropertyNumber('232k')).toBe(232_000)
    expect(parsePropertyNumber('85k/s')).toBe(85_000)
    expect(parsePropertyNumber('41k+')).toBe(41_000)
    expect(parsePropertyNumber('12ms')).toBe(12)
    expect(parsePropertyNumber('99.95%')).toBe(99.95)
    expect(parsePropertyNumber('2024')).toBe(2024)
    expect(parsePropertyNumber('5k rpm')).toBe(5000)
    expect(parsePropertyNumber('Go 1.24')).toBeNull()
    expect(parsePropertyNumber('Tier 0')).toBeNull()
    expect(parsePropertyNumber('Postgres 16')).toBeNull()
    expect(parsePropertyNumber('Negotiation')).toBeNull()
    expect(parsePropertyNumber('')).toBeNull()
  })

  test('formatAggValue formats currencies, percents, latencies, and plain numbers', () => {
    expect(formatAggValue(2540000, '$240,000')).toBe('$2,540,000')
    expect(formatAggValue(995000, '$310,000')).toBe('$995,000')
    expect(formatAggValue(99.95, '99.95%')).toBe('99.95%')
    expect(formatAggValue(18, '12ms')).toBe('18ms')
    expect(formatAggValue(2400)).toBe('2,400')
  })

  test('getTypePropertyStats returns coverage and numeric/currency flags sorted by coverage', () => {
    const crm = createCrmNetworkDocument()
    const dealStats = getTypePropertyStats(crm, 'entity:deal')
    expect(dealStats.map((s) => s.key)).toEqual(['arr', 'stage'])
    expect(dealStats[0]).toMatchObject({
      key: 'arr',
      count: 11,
      total: 11,
      coverage: 1,
      isNumeric: true,
      isCurrency: true,
    })
    expect(dealStats[1]).toMatchObject({
      key: 'stage',
      isNumeric: false,
      isCurrency: false,
    })

    const dealNode = crm.nodes.find((n) => n.id === 'deal-renewal')!
    expect(getEntityProperty(dealNode, 'arr')).toBe('$240,000')
    expect(getNodeDisplayLabel(dealNode)).toBe('Acme Enterprise Renewal')
  })
})

describe('traversal and pathfinding', () => {
  test('getMultiHopNeighborhood and traceDirectional work on System Architecture', () => {
    const sys = createSystemArchitectureDocument()
    const hop1Out = getMultiHopNeighborhood(sys, ['gw-partner'], 1, 'out')
    expect([...hop1Out.nodeIds].sort()).toEqual([
      'gw-partner',
      'svc-catalog',
      'svc-inventory',
    ])

    const downstream = traceDirectional(sys, 'db-orders', 'downstream')
    expect(downstream.nodeIds.has('q-events')).toBe(true)
    expect(downstream.nodeIds.has('q-dispatch')).toBe(true)
    expect(downstream.nodeIds.has('q-settlements')).toBe(true)

    const upstream = traceDirectional(sys, 'q-dispatch', 'upstream')
    expect(upstream.nodeIds.has('q-events')).toBe(true)
    expect(upstream.nodeIds.has('db-orders')).toBe(true)
    expect(upstream.nodeIds.has('svc-orders')).toBe(true)
    expect(upstream.nodeIds.has('gw-edge')).toBe(true)
    expect(upstream.nodeIds.has('team-platform')).toBe(true)
  })

  test('findShortestPath and findAllSimplePaths find Partner API Gateway -> Search Service routes', () => {
    const sys = createSystemArchitectureDocument()
    const shortest = findShortestPath(sys, 'gw-partner', 'svc-search', false)
    expect(shortest).not.toBeNull()
    expect(shortest!.nodeIds[0]).toBe('gw-partner')
    expect(shortest!.nodeIds[shortest!.nodeIds.length - 1]).toBe('svc-search')
    expect(shortest!.nodeIds).toEqual([
      'gw-partner',
      'svc-catalog',
      'gw-edge',
      'svc-search',
    ])

    const allPaths = findAllSimplePaths(sys, 'gw-partner', 'svc-search', {
      maxHops: 6,
      directed: false,
      maxPaths: 8,
    })
    expect(allPaths.length).toBeGreaterThanOrEqual(2)
    // Includes the CDC/data-pipeline path through Catalog DB -> Catalog Sync -> Search Index
    expect(
      allPaths.some(
        (p) =>
          p.nodeIds.includes('db-catalog') &&
          p.nodeIds.includes('q-catalog-sync') &&
          p.nodeIds.includes('db-search'),
      ),
    ).toBe(true)
  })

  test('findSharedNeighbors separates shared and unique neighbors', () => {
    const kg = createKnowledgeGraphDocument()
    const result = findSharedNeighbors(kg, ['c-gnn', 'c-attention'], 1)
    expect(result.sharedIds.has('ds-ogb')).toBe(true)
    expect(result.sharedIds.has('ds-cora')).toBe(true)
    expect(result.uniqueBySeed.get('c-gnn')?.has('p-mpnn')).toBe(true)
    expect(result.uniqueBySeed.get('c-attention')?.has('p-gat')).toBe(true)
  })
})

describe('query parser & filter evaluator', () => {
  test('parses quoted values, types, relations, degrees, and numeric comparisons', () => {
    const tokens = parseQuery(
      'type:Service tier="Tier 0" rel:WRITES in>=1 out>0 auth',
    )
    expect(tokens).toEqual([
      { kind: 'type', value: 'Service' },
      { kind: 'prop', key: 'tier', op: '=', value: 'Tier 0' },
      { kind: 'rel', value: 'WRITES' },
      { kind: 'degree', dir: 'in', op: '>=', value: 1 },
      { kind: 'degree', dir: 'out', op: '>', value: 0 },
      { kind: 'text', value: 'auth' },
    ])
  })

  test('evaluates structured queries across presets', () => {
    const sys = createSystemArchitectureDocument()
    const tier0 = evaluateQuery(sys, 'type:Service tier="Tier 0"')
    expect([...tier0.matchedIds].sort()).toEqual(['svc-auth', 'svc-permissions'])

    const noIn = evaluateQuery(sys, 'type:Service in=0')
    expect([...noIn.matchedIds]).toEqual(['svc-notify'])

    const crm = createCrmNetworkDocument()
    const bigDeals = evaluateQuery(crm, 'type:Deal stage=Negotiation arr>=250000')
    expect([...bigDeals.matchedIds].sort()).toEqual([
      'deal-compliance',
      'deal-supply',
    ])

    const kg = createKnowledgeGraphDocument()
    const topAuthors = evaluateQuery(kg, 'type:Author hIndex>=45')
    expect(topAuthors.matchedIds.has('a-silva')).toBe(true)
    expect(topAuthors.matchedIds.has('a-patel')).toBe(true)
    expect(topAuthors.matchedIds.has('a-lind')).toBe(false)
  })
})

describe('topology, schema prediction & hygiene', () => {
  test('detects Users DB as hub, shared writers on DBs, and verb/triple counts', () => {
    const sys = createSystemArchitectureDocument()
    const degrees = computeDegrees(sys)
    expect(degrees.get('db-users')).toEqual({ in: 4, out: 1, total: 5 })

    const hubs = getTopologyLensMatches(sys, 'hubs')
    expect(hubs.nodeIds.has('db-users')).toBe(true)
    expect(hubs.badges.get('db-users')).toBe('IN 4 · OUT 1')

    const writers = getTopologyLensMatches(sys, 'shared-writers')
    expect(writers.nodeIds.has('db-sessions')).toBe(true)
    expect(writers.badges.get('db-sessions')).toBe('2× WRITES')
    expect(writers.nodeIds.has('db-orders')).toBe(true)

    const verbs = getEdgeVerbCounts(sys)
    expect(verbs[0].label).toBe('ROUTES_TO')
    expect(verbs[0].count).toBe(14)

    const triples = computeSchemaTriples(sys)
    expect(triples[0]).toMatchObject({
      fromType: 'entity:gateway',
      label: 'ROUTES_TO',
      toType: 'entity:service',
      count: 14,
    })

    const nextFromGateway = predictNextPatterns(sys, 'entity:gateway', 'out')
    expect(nextFromGateway[0]).toMatchObject({
      verb: 'ROUTES_TO',
      targetType: 'entity:service',
    })
    expect(nextFromGateway[0].defaultKeys).toContain('runtime')
  })

  test('computeHygieneReport flags Notification Service broken link & Kestrel EU Expansion rescue candidate Liam Gallagher', () => {
    const sys = createSystemArchitectureDocument()
    const sysReport = computeHygieneReport(sys)
    expect(
      sysReport.brokenLinks.find((b) => b.nodeId === 'svc-notify'),
    ).toMatchObject({
      nodeId: 'svc-notify',
      kind: 'no-incoming',
    })

    const crm = createCrmNetworkDocument()
    const product = crm.entityTypes!.find(t => t.type === 'entity:product')!
    product.attributes = product.attributes!.map(field => field.key === 'tier' ? { ...field, required: true } : field)
    const crmReport = computeHygieneReport(crm)
    const kestrelIssue = crmReport.singleThreaded.find(
      (i) => i.nodeId === 'deal-kestrel-eu',
    )
    expect(kestrelIssue).toBeDefined()
    expect(kestrelIssue!.soleNeighborId).toBe('p-sofia')
    expect(kestrelIssue!.rescueCandidateId).toBe('p-liam')
    expect(kestrelIssue!.rescueVerb).toBe('APPROVES')

    // Product tier is missing on prod-cloud & prod-enterprise
    expect(
      crmReport.missingProperties.some(
        (m) => m.nodeId === 'prod-cloud' && m.missingKeys.includes('tier'),
      ),
    ).toBe(true)
  })
})

describe('deduplicated multi-hop rollups', () => {
  test('London 3-hop ARR rollup deduplicates Meridian diamond and equals $995,000', () => {
    const crm = createCrmNetworkDocument()
    const spec: RollupSpec = {
      id: 'london-arr',
      label: 'Total Deal ARR',
      hops: [
        { direction: 'in', verb: 'HQ_IN', targetType: 'entity:company' },
        { direction: 'in', verb: 'WORKS_AT', targetType: 'entity:person' },
        { direction: 'out', targetType: 'entity:deal' },
      ],
      propertyKey: 'arr',
      aggregation: 'sum',
    }

    const result = evaluateRollup(crm, 'loc-london', spec)
    expect(result.value).toBe(995_000)
    expect(result.formatted).toBe('$995,000')
    expect([...result.targetIds].sort()).toEqual([
      'deal-clinical',
      'deal-kestrel-eu',
      'deal-supply',
    ])
    // Both paths into the diamond are captured in provenance edges
    expect(result.pathEdgeIds.has('e-amara-clin')).toBe(true)
    expect(result.pathEdgeIds.has('e-oliver-clin')).toBe(true)
  })

  test('suggestRollupPaths mines multi-hop deal ARR rollup for Location', () => {
    const crm = createCrmNetworkDocument()
    const suggestions = suggestRollupPaths(crm, 'entity:location')
    const arrRollup = suggestions.find(
      (s) => s.propertyKey === 'arr' && s.aggregation === 'sum',
    )
    expect(arrRollup).toBeDefined()
    const london = evaluateRollup(crm, 'loc-london', arrRollup!)
    expect(london.value).toBe(995_000)
    expect(london.formatted).toBe('$995,000')
  })
})

describe('pivot & relation matrix queries', () => {
  test('computeCardGridData supports 2-hop dot-notation keys like Company.segment', () => {
    const crm = createCrmNetworkDocument()
    const grid = computeCardGridData(
      crm,
      'entity:deal',
      'stage',
      'Company.segment',
    )
    expect(grid.cols.map((c) => c.label)).toEqual([
      'Discovery',
      'Proposal',
      'Negotiation',
      'Commit',
      'Closed Won',
    ])
    expect(grid.rows.map((r) => r.label)).toEqual([
      'Enterprise',
      'Growth',
      'Mid-Market',
    ])
    expect(grid.cells.get('Enterprise::Negotiation')?.sort()).toEqual([
      'deal-compliance',
      'deal-renewal',
      'deal-supply',
    ])
    expect(grid.grandTotalText).toBe('$2,540,000')
  })

  test('computeRelationMatrixData identifies mutating writes & contrast relations', () => {
    const sys = createSystemArchitectureDocument()
    const sysMatrix = computeRelationMatrixData(
      sys,
      'entity:service',
      'entity:database',
      1,
    )
    expect(sysMatrix.cells.get('svc-orders::db-orders')).toMatchObject({
      label: 'WRITES',
      isMutating: true,
      isContrast: false,
    })
    expect(sysMatrix.cells.get('svc-auth::db-users')).toMatchObject({
      label: 'READS',
      isMutating: false,
      isContrast: false,
    })

    const kg = createKnowledgeGraphDocument()
    const kgMatrix = computeRelationMatrixData(
      kg,
      'entity:concept',
      'entity:dataset',
      1,
    )
    expect(kgMatrix.cells.get('c-heterophily::ds-cora')).toMatchObject({
      label: 'CONTRASTED_ON',
      isContrast: true,
    })
  })
})
