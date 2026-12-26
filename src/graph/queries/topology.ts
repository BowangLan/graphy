import {
  isEntityNode,
  isEntityNodeType,
  type MindMapDocument,
  type NodeType,
} from '../model'
import { getEditablePropertyStats } from './properties'

export type TopologyLensId =
  | 'hubs'
  | 'shared-writers'
  | 'single-threaded'
  | 'no-incoming'
  | 'no-outgoing'
  | 'isolated'

export type NodeDegree = {
  in: number
  out: number
  total: number
}

export type SchemaTriple = {
  fromType: NodeType
  label: string
  toType: NodeType
  count: number
}

export type PredictedPattern = {
  verb: string
  targetType: NodeType
  count: number
  defaultKeys: string[]
}

const MUTATING_VERBS = new Set([
  'WRITES',
  'UPDATES',
  'DELETES',
  'MUTATES',
  'MODIFIES',
])

/** Computes incoming, outgoing, and total degree for every node in `doc`. */
export function computeDegrees(doc: MindMapDocument): Map<string, NodeDegree> {
  const degrees = new Map<string, NodeDegree>()
  for (const node of doc.nodes) {
    degrees.set(node.id, { in: 0, out: 0, total: 0 })
  }
  for (const edge of doc.edges) {
    const fromDeg = degrees.get(edge.from.nodeId)
    if (fromDeg) {
      fromDeg.out += 1
      fromDeg.total += 1
    }
    const toDeg = degrees.get(edge.to.nodeId)
    if (toDeg) {
      toDeg.in += 1
      toDeg.total += 1
    }
  }
  return degrees
}

/** Evaluates a structural topology lens across the graph and returns matches + badges. */
export function getTopologyLensMatches(
  doc: MindMapDocument,
  lens: TopologyLensId,
): { nodeIds: Set<string>; badges: Map<string, string> } {
  const degrees = computeDegrees(doc)
  const nodeIds = new Set<string>()
  const badges = new Map<string, string>()

  switch (lens) {
    case 'hubs': {
      const positive = [...degrees.entries()]
        .filter(([, deg]) => deg.total > 0)
        .sort((a, b) => b[1].total - a[1].total)
      if (positive.length === 0) break

      const topCount = Math.max(1, Math.ceil(doc.nodes.length * 0.15))
      const topCutoff =
        positive[Math.min(topCount - 1, positive.length - 1)][1].total

      for (const [id, deg] of positive) {
        if (deg.total >= 4 || deg.total >= topCutoff) {
          nodeIds.add(id)
          badges.set(id, `IN ${deg.in} · OUT ${deg.out}`)
        }
      }
      break
    }

    case 'shared-writers': {
      const hasMutatingEdges = doc.edges.some((edge) =>
        MUTATING_VERBS.has(edge.label?.trim().toUpperCase() ?? ''),
      )

      const incomingByNode = new Map<string, string[]>()
      for (const edge of doc.edges) {
        const verb = edge.label?.trim().toUpperCase() ?? ''
        let list = incomingByNode.get(edge.to.nodeId)
        if (!list) {
          list = []
          incomingByNode.set(edge.to.nodeId, list)
        }
        list.push(verb)
      }

      for (const [id, verbs] of incomingByNode) {
        if (hasMutatingEdges) {
          const mutating = verbs.filter((verb) => MUTATING_VERBS.has(verb))
          if (mutating.length >= 2) {
            nodeIds.add(id)
            const unique = [...new Set(mutating)]
            badges.set(
              id,
              unique.length === 1
                ? `${mutating.length}× ${unique[0]}`
                : `${mutating.length}× ${unique.join('/')}`,
            )
          }
        } else {
          const counts = new Map<string, number>()
          for (const verb of verbs) {
            if (!verb) continue
            counts.set(verb, (counts.get(verb) ?? 0) + 1)
          }
          let topVerb = ''
          let maxCount = 0
          for (const [verb, count] of counts) {
            if (count > maxCount) {
              maxCount = count
              topVerb = verb
            }
          }
          if (maxCount >= 2) {
            nodeIds.add(id)
            badges.set(id, `${maxCount}× ${topVerb}`)
          }
        }
      }
      break
    }

    case 'single-threaded': {
      for (const node of doc.nodes) {
        if (!isEntityNode(node)) continue
        const deg = degrees.get(node.id)
        if (deg && deg.in === 1) {
          nodeIds.add(node.id)
          badges.set(node.id, '1 IN')
        }
      }
      break
    }

    case 'no-incoming': {
      for (const [id, deg] of degrees) {
        if (deg.in === 0) {
          nodeIds.add(id)
          badges.set(id, 'IN 0')
        }
      }
      break
    }

    case 'no-outgoing': {
      for (const [id, deg] of degrees) {
        if (deg.out === 0) {
          nodeIds.add(id)
          badges.set(id, 'OUT 0')
        }
      }
      break
    }

    case 'isolated': {
      for (const [id, deg] of degrees) {
        if (deg.total === 0) {
          nodeIds.add(id)
          badges.set(id, 'DEG 0')
        }
      }
      break
    }
  }

  return { nodeIds, badges }
}

/** Counts distinct non-empty relationship labels across the document, sorted descending. */
export function getEdgeVerbCounts(
  doc: MindMapDocument,
): { label: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const edge of doc.edges) {
    const label = edge.label?.trim()
    if (!label) continue
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

/** Aggregates `(fromType, label, toType)` schema triples across all edges, sorted descending. */
export function computeSchemaTriples(doc: MindMapDocument): SchemaTriple[] {
  const typeById = new Map(doc.nodes.map((node) => [node.id, node.type]))
  const triples = new Map<string, SchemaTriple>()

  for (const edge of doc.edges) {
    const fromType = typeById.get(edge.from.nodeId)
    const toType = typeById.get(edge.to.nodeId)
    if (!fromType || !toType) continue
    const label = edge.label?.trim() ?? ''
    const key = `${fromType}::${label}::${toType}`
    const existing = triples.get(key)
    if (existing) {
      existing.count += 1
    } else {
      triples.set(key, { fromType, label, toType, count: 1 })
    }
  }

  return [...triples.values()].sort(
    (a, b) =>
      b.count - a.count ||
      a.fromType.localeCompare(b.fromType) ||
      a.label.localeCompare(b.label) ||
      a.toType.localeCompare(b.toType),
  )
}

/**
 * Predicts the highest-frequency `(verb, targetType)` patterns outgoing from or
 * incoming to `sourceType`, along with default property keys for `targetType`.
 */
export function predictNextPatterns(
  doc: MindMapDocument,
  sourceType: NodeType,
  direction: 'out' | 'in',
): PredictedPattern[] {
  const triples = computeSchemaTriples(doc)
  const keyCache = new Map<NodeType, string[]>()

  const getDefaultKeys = (targetType: NodeType): string[] => {
    const cached = keyCache.get(targetType)
    if (cached) return cached
    if (!isEntityNodeType(targetType)) {
      keyCache.set(targetType, [])
      return []
    }
    const stats = getEditablePropertyStats(doc, targetType)
    const highCoverage = stats
      .filter((stat) => stat.coverage >= 0.35)
      .map((stat) => stat.key)
    const keys =
      highCoverage.length > 0
        ? highCoverage
        : stats.slice(0, 2).map((stat) => stat.key)
    keyCache.set(targetType, keys)
    return keys
  }

  const patterns: PredictedPattern[] = []
  for (const triple of triples) {
    if (direction === 'out' && triple.fromType === sourceType) {
      patterns.push({
        verb: triple.label,
        targetType: triple.toType,
        count: triple.count,
        defaultKeys: getDefaultKeys(triple.toType),
      })
    } else if (direction === 'in' && triple.toType === sourceType) {
      patterns.push({
        verb: triple.label,
        targetType: triple.fromType,
        count: triple.count,
        defaultKeys: getDefaultKeys(triple.fromType),
      })
    }
  }

  return patterns.sort(
    (a, b) => b.count - a.count || a.verb.localeCompare(b.verb),
  )
}
