import {
  isEntityNode,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapEdge,
} from '../model'
import { getEntityTypeConfig } from '../node-types'
import {
  formatAggValue,
  getEntityProperty,
  getTypePropertyStats,
  parsePropertyNumber,
} from './properties'

export type RollupHop = {
  direction: 'in' | 'out' | 'any'
  verb?: string
  targetType?: EntityNodeType
}

export type RollupAggregation = 'count' | 'sum' | 'avg' | 'min' | 'max'

export type RollupSpec = {
  id: string
  label: string
  hops: RollupHop[]
  propertyKey?: string
  aggregation: RollupAggregation
}

export type RollupResult = {
  value: number | null
  formatted: string
  targetIds: Set<string>
  pathNodeIds: Set<string>
  pathEdgeIds: Set<string>
  perTargetContribution: Map<string, string>
}

/**
 * Evaluates a deduplicated 1–3 hop rollup from `startNodeId`, preventing cycles
 * and diamond double-counting while recording exact provenance nodes & edges.
 */
export function evaluateRollup(
  doc: MindMapDocument,
  startNodeId: string,
  spec: RollupSpec,
): RollupResult {
  const nodeById = new Map(doc.nodes.map((node) => [node.id, node]))
  const empty: RollupResult = {
    value: spec.aggregation === 'count' ? 0 : null,
    formatted: spec.aggregation === 'count' ? '0' : '—',
    targetIds: new Set(),
    pathNodeIds: new Set(),
    pathEdgeIds: new Set(),
    perTargetContribution: new Map(),
  }

  if (!nodeById.has(startNodeId) || spec.hops.length === 0) {
    return empty
  }

  const outEdges = new Map<string, MindMapEdge[]>()
  const inEdges = new Map<string, MindMapEdge[]>()
  for (const edge of doc.edges) {
    let outList = outEdges.get(edge.from.nodeId)
    if (!outList) {
      outList = []
      outEdges.set(edge.from.nodeId, outList)
    }
    outList.push(edge)

    let inList = inEdges.get(edge.to.nodeId)
    if (!inList) {
      inList = []
      inEdges.set(edge.to.nodeId, inList)
    }
    inList.push(edge)
  }

  let frontier = new Set<string>([startNodeId])
  const visited = new Set<string>([startNodeId])
  const parentsAtHop: Array<
    Map<string, Array<{ prevId: string; edgeId: string }>>
  > = []

  for (const hop of spec.hops) {
    const nextFrontier = new Set<string>()
    const parents = new Map<string, Array<{ prevId: string; edgeId: string }>>()
    const expectedVerb = hop.verb?.trim().toUpperCase()

    for (const currId of frontier) {
      const candidates: Array<{ nextId: string; edge: MindMapEdge }> = []
      if (hop.direction === 'out' || hop.direction === 'any') {
        for (const edge of outEdges.get(currId) ?? []) {
          candidates.push({ nextId: edge.to.nodeId, edge })
        }
      }
      if (hop.direction === 'in' || hop.direction === 'any') {
        for (const edge of inEdges.get(currId) ?? []) {
          candidates.push({ nextId: edge.from.nodeId, edge })
        }
      }

      for (const { nextId, edge } of candidates) {
        if (visited.has(nextId)) continue
        if (
          expectedVerb &&
          (edge.label?.trim().toUpperCase() ?? '') !== expectedVerb
        ) {
          continue
        }
        const nextNode = nodeById.get(nextId)
        if (!nextNode) continue
        if (hop.targetType && nextNode.type !== hop.targetType) continue

        nextFrontier.add(nextId)
        let list = parents.get(nextId)
        if (!list) {
          list = []
          parents.set(nextId, list)
        }
        list.push({ prevId: currId, edgeId: edge.id })
      }
    }

    for (const id of nextFrontier) visited.add(id)
    parentsAtHop.push(parents)
    frontier = nextFrontier
    if (frontier.size === 0) break
  }

  const targetIds = frontier
  if (targetIds.size === 0) {
    return empty
  }

  // Backtrack from reached targets to collect only active provenance nodes and edges.
  const pathNodeIds = new Set<string>(targetIds)
  const pathEdgeIds = new Set<string>()
  let backtrackLayer = new Set<string>(targetIds)
  for (let i = parentsAtHop.length - 1; i >= 0; i -= 1) {
    const parents = parentsAtHop[i]
    const prevLayer = new Set<string>()
    for (const nodeId of backtrackLayer) {
      for (const link of parents.get(nodeId) ?? []) {
        pathEdgeIds.add(link.edgeId)
        pathNodeIds.add(link.prevId)
        prevLayer.add(link.prevId)
      }
    }
    backtrackLayer = prevLayer
  }

  const perTargetContribution = new Map<string, string>()

  if (spec.aggregation === 'count') {
    for (const id of targetIds) {
      perTargetContribution.set(id, '1')
    }
    const value = targetIds.size
    return {
      value,
      formatted: String(value),
      targetIds,
      pathNodeIds,
      pathEdgeIds,
      perTargetContribution,
    }
  }

  const key = spec.propertyKey
  if (!key) {
    return {
      value: null,
      formatted: '—',
      targetIds,
      pathNodeIds,
      pathEdgeIds,
      perTargetContribution,
    }
  }

  const numbers: number[] = []
  let sampleRaw: string | undefined

  for (const id of targetIds) {
    const node = nodeById.get(id)
    if (!node) continue
    const raw = getEntityProperty(node, key)
    if (raw === undefined) continue
    const parsed = parsePropertyNumber(raw)
    if (parsed === null) continue
    if (sampleRaw === undefined) sampleRaw = raw
    numbers.push(parsed)
    perTargetContribution.set(id, raw)
  }

  if (numbers.length === 0) {
    return {
      value: null,
      formatted: '—',
      targetIds,
      pathNodeIds,
      pathEdgeIds,
      perTargetContribution,
    }
  }

  let value: number
  switch (spec.aggregation) {
    case 'sum':
      value = numbers.reduce((acc, n) => acc + n, 0)
      break
    case 'avg':
      value = numbers.reduce((acc, n) => acc + n, 0) / numbers.length
      break
    case 'min':
      value = Math.min(...numbers)
      break
    case 'max':
      value = Math.max(...numbers)
      break
  }

  return {
    value,
    formatted: formatAggValue(value, sampleRaw),
    targetIds,
    pathNodeIds,
    pathEdgeIds,
    perTargetContribution,
  }
}

const AVG_PREFERRED_KEYS = new Set(['hindex', 'sla', 'p99', 'year', 'score'])

/**
 * Mines meaningful 1–3 hop rollup specs (numeric sums/avgs and counts) for
 * `entityType` from the graph's actual edge schema.
 */
export function suggestRollupPaths(
  doc: MindMapDocument,
  entityType: EntityNodeType,
): RollupSpec[] {
  const nodeById = new Map(doc.nodes.map((node) => [node.id, node]))

  type Transition = {
    direction: 'in' | 'out'
    targetType: EntityNodeType
    verbs: Set<string>
    count: number
  }

  const adj = new Map<EntityNodeType, Map<string, Transition>>()
  const record = (
    fromType: EntityNodeType,
    direction: 'in' | 'out',
    targetType: EntityNodeType,
    verb: string,
  ) => {
    let byKey = adj.get(fromType)
    if (!byKey) {
      byKey = new Map()
      adj.set(fromType, byKey)
    }
    const key = `${direction}::${targetType}`
    let entry = byKey.get(key)
    if (!entry) {
      entry = { direction, targetType, verbs: new Set(), count: 0 }
      byKey.set(key, entry)
    }
    entry.count += 1
    if (verb) entry.verbs.add(verb)
  }

  for (const edge of doc.edges) {
    const fromNode = nodeById.get(edge.from.nodeId)
    const toNode = nodeById.get(edge.to.nodeId)
    if (!fromNode || !toNode) continue
    if (!isEntityNode(fromNode) || !isEntityNode(toNode)) continue
    if (fromNode.type === toNode.type) continue
    const verb = edge.label?.trim() ?? ''
    record(fromNode.type, 'out', toNode.type, verb)
    record(toNode.type, 'in', fromNode.type, verb)
  }

  type DiscoveredPath = {
    hops: RollupHop[]
    targetType: EntityNodeType
    weight: number
  }

  const discovered: DiscoveredPath[] = []
  const queue: Array<{
    currType: EntityNodeType
    hops: RollupHop[]
    visitedTypes: Set<EntityNodeType>
    weight: number
  }> = [
    {
      currType: entityType,
      hops: [],
      visitedTypes: new Set([entityType]),
      weight: 0,
    },
  ]

  while (queue.length > 0) {
    const state = queue.shift()!
    if (state.hops.length >= 3) continue
    const transitions = [...(adj.get(state.currType)?.values() ?? [])].sort(
      (a, b) => b.count - a.count,
    )
    for (const tr of transitions) {
      if (state.visitedTypes.has(tr.targetType)) continue
      const hop: RollupHop = {
        direction: tr.direction,
        ...(tr.verbs.size === 1 ? { verb: [...tr.verbs][0] } : {}),
        targetType: tr.targetType,
      }
      const nextHops = [...state.hops, hop]
      const nextWeight = state.weight + tr.count
      discovered.push({
        hops: nextHops,
        targetType: tr.targetType,
        weight: nextWeight,
      })
      if (nextHops.length < 3) {
        const nextVisited = new Set(state.visitedTypes)
        nextVisited.add(tr.targetType)
        queue.push({
          currType: tr.targetType,
          hops: nextHops,
          visitedTypes: nextVisited,
          weight: nextWeight,
        })
      }
    }
  }

  const suggestions: Array<{ spec: RollupSpec; priority: number }> = []
  const seenIds = new Set<string>()
  const typeLabel = (t: EntityNodeType) =>
    getEntityTypeConfig(doc.entityTypes, t)?.label ?? t.replace(/^entity:/, '')

  for (const path of discovered) {
    const targetLabel = typeLabel(path.targetType)
    const pathSlug = path.hops
      .map((h) => `${h.direction}-${h.targetType?.replace(/^entity:/, '') ?? 'any'}`)
      .join('__')

    const stats = getTypePropertyStats(doc, path.targetType)
    for (const stat of stats) {
      if (!stat.isNumeric || stat.coverage < 0.5) continue
      const agg: RollupAggregation = AVG_PREFERRED_KEYS.has(
        stat.key.toLowerCase(),
      )
        ? 'avg'
        : 'sum'
      const id = `rollup:${entityType}:${pathSlug}:${agg}:${stat.key}`
      if (seenIds.has(id)) continue
      seenIds.add(id)

      const prefix = agg === 'sum' ? 'Total' : 'Avg'
      const label = `${prefix} ${targetLabel} ${stat.key.toUpperCase()}`
      const priority =
        (stat.isCurrency ? 100 : 50) - path.hops.length * 5 + path.weight * 0.1
      suggestions.push({
        spec: {
          id,
          label,
          hops: path.hops,
          propertyKey: stat.key,
          aggregation: agg,
        },
        priority,
      })
    }

    const countId = `rollup:${entityType}:${pathSlug}:count`
    if (!seenIds.has(countId)) {
      seenIds.add(countId)
      const priority = 30 - path.hops.length * 6 + path.weight * 0.1
      suggestions.push({
        spec: {
          id: countId,
          label: `${targetLabel} Count`,
          hops: path.hops,
          aggregation: 'count',
        },
        priority,
      })
    }
  }

  return suggestions
    .sort((a, b) => b.priority - a.priority || a.spec.label.localeCompare(b.spec.label))
    .slice(0, 12)
    .map((entry) => entry.spec)
}
