import {
  isEntityNode,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapEdge,
  type MindMapNode,
  type NodeType,
} from '../model'
import { getAttributes, normalizeKey, valueError } from '../attributes'
import { createDerivedProjection } from '../derived-attributes'
import { computeDegrees, predictNextPatterns } from './topology'

export type MissingPropertyIssue = {
  nodeId: string
  entityType: EntityNodeType
  missingKeys: string[]
}

export type BrokenLinkIssue = {
  nodeId: string
  kind: 'no-incoming' | 'no-outgoing' | 'isolated'
  badge: string
}

export type SingleThreadedIssue = {
  nodeId: string
  soleNeighborId: string
  rescueCandidateId?: string
  rescueVerb?: string
}

export type HygieneReport = {
  missingProperties: MissingPropertyIssue[]
  invalidProperties: {
    nodeId: string
    entityType: EntityNodeType
    invalidKeys: string[]
  }[]
  brokenLinks: BrokenLinkIssue[]
  singleThreaded: SingleThreadedIssue[]
  totalCount: number
}

const MANAGER_VERBS = new Set([
  'REPORTS_TO',
  'MANAGED_BY',
  'SUPERVISED_BY',
  'ESCALATES_TO',
])

/**
 * Audits the graph for missing schema properties, unexpected broken links
 * relative to same-type peers, and single-threaded entities with optional
 * 2-hop manager rescue candidates.
 */
export function computeHygieneReport(doc: MindMapDocument): HygieneReport {
  const missingProperties: MissingPropertyIssue[] = []
  const brokenLinks: BrokenLinkIssue[] = []
  const singleThreaded: SingleThreadedIssue[] = []

  // Resolve relationships for callers using a source document as well as the store view.
  const fieldsByType = new Map(
    doc.entityTypes?.map((t) => [t.type, getAttributes(t)]),
  )
  const invalidProperties: HygieneReport['invalidProperties'] = []
  const needsProjection = doc.nodes.some(
    (node) =>
      isEntityNode(node) &&
      fieldsByType
        .get(node.type)
        ?.some(
          (field) =>
            field.kind === 'relationship' &&
            field.required &&
            !node.data.properties.some(
              (p) => p.key === field.key && p.derivedValues,
            ),
        ),
  )
  const view = needsProjection ? createDerivedProjection()(doc) : doc
  for (const node of view.nodes) {
    if (!isEntityNode(node)) continue
    const missingKeys: string[] = []
    const invalidKeys: string[] = []
    const fields = fieldsByType.get(node.type)
    if (!fields?.length) continue
    const properties = new Map(
      node.data.properties.map((p) => [normalizeKey(p.key), p]),
    )
    for (const field of fields) {
      const property = properties.get(normalizeKey(field.key))
      const value =
        field.kind === 'relationship' && !property?.derivedValues
          ? ''
          : (property?.value ?? '')
      if (field.required && !value.trim()) missingKeys.push(field.key)
      else if (valueError(field, value)) invalidKeys.push(field.key)
    }
    if (missingKeys.length)
      missingProperties.push({
        nodeId: node.id,
        entityType: node.type,
        missingKeys,
      })
    if (invalidKeys.length)
      invalidProperties.push({
        nodeId: node.id,
        entityType: node.type,
        invalidKeys,
      })
  }

  // 2. Broken links compared to peer degree norms
  const degrees = computeDegrees(doc)
  const nodesByType = new Map<NodeType, MindMapNode[]>()
  for (const node of doc.nodes) {
    let list = nodesByType.get(node.type)
    if (!list) {
      list = []
      nodesByType.set(node.type, list)
    }
    list.push(node)
  }

  const typeInNorm = new Map<NodeType, number>()
  const typeOutNorm = new Map<NodeType, number>()
  for (const [type, list] of nodesByType) {
    let hasIn = 0
    let hasOut = 0
    for (const node of list) {
      const deg = degrees.get(node.id)
      if (deg && deg.in > 0) hasIn += 1
      if (deg && deg.out > 0) hasOut += 1
    }
    typeInNorm.set(type, list.length > 0 ? hasIn / list.length : 0)
    typeOutNorm.set(type, list.length > 0 ? hasOut / list.length : 0)
  }

  for (const node of doc.nodes) {
    const deg = degrees.get(node.id) ?? { in: 0, out: 0, total: 0 }
    if (deg.total === 0) {
      brokenLinks.push({
        nodeId: node.id,
        kind: 'isolated',
        badge: 'ISOLATED',
      })
      continue
    }
    if (deg.in === 0 && (typeInNorm.get(node.type) ?? 0) > 0.5) {
      brokenLinks.push({
        nodeId: node.id,
        kind: 'no-incoming',
        badge: 'NO INCOMING',
      })
      continue
    }
    if (deg.out === 0 && (typeOutNorm.get(node.type) ?? 0) > 0.5) {
      brokenLinks.push({
        nodeId: node.id,
        kind: 'no-outgoing',
        badge: 'NO OUTGOING',
      })
    }
  }

  // 3. Single-threaded entity nodes (in === 1) + 2-hop REPORTS_TO rescue candidates
  const nodeById = new Map(doc.nodes.map((node) => [node.id, node]))
  const incomingEdgesByNode = new Map<string, MindMapEdge[]>()
  const outgoingEdgesByNode = new Map<string, MindMapEdge[]>()
  const connectedPairs = new Set<string>()

  for (const edge of doc.edges) {
    let inList = incomingEdgesByNode.get(edge.to.nodeId)
    if (!inList) {
      inList = []
      incomingEdgesByNode.set(edge.to.nodeId, inList)
    }
    inList.push(edge)

    let outList = outgoingEdgesByNode.get(edge.from.nodeId)
    if (!outList) {
      outList = []
      outgoingEdgesByNode.set(edge.from.nodeId, outList)
    }
    outList.push(edge)

    connectedPairs.add(`${edge.from.nodeId}::${edge.to.nodeId}`)
    connectedPairs.add(`${edge.to.nodeId}::${edge.from.nodeId}`)
  }

  for (const node of doc.nodes) {
    if (!isEntityNode(node)) continue
    const incoming = incomingEdgesByNode.get(node.id) ?? []
    if (incoming.length !== 1) continue

    const soleNeighborId = incoming[0].from.nodeId
    const neighborOut = outgoingEdgesByNode.get(soleNeighborId) ?? []

    let rescueCandidateId: string | undefined
    let rescueVerb: string | undefined

    for (const edge of neighborOut) {
      const verb = edge.label?.trim().toUpperCase() ?? ''
      if (!MANAGER_VERBS.has(verb)) continue
      const candidateId = edge.to.nodeId
      if (
        candidateId === node.id ||
        connectedPairs.has(`${candidateId}::${node.id}`)
      ) {
        continue
      }
      rescueCandidateId = candidateId
      const candidateNode = nodeById.get(candidateId)
      const existingSameTypeEdge = (
        outgoingEdgesByNode.get(candidateId) ?? []
      ).find((outEdge) => {
        const target = nodeById.get(outEdge.to.nodeId)
        return target?.type === node.type && Boolean(outEdge.label?.trim())
      })
      if (existingSameTypeEdge?.label) {
        rescueVerb = existingSameTypeEdge.label.trim()
      } else if (candidateNode) {
        const predicted = predictNextPatterns(
          doc,
          candidateNode.type,
          'out',
        ).find((pattern) => pattern.targetType === node.type && pattern.verb)
        rescueVerb = predicted?.verb || 'SPONSORS'
      } else {
        rescueVerb = 'SPONSORS'
      }
      break
    }

    singleThreaded.push({
      nodeId: node.id,
      soleNeighborId,
      ...(rescueCandidateId ? { rescueCandidateId, rescueVerb } : {}),
    })
  }

  // Prioritize issues that have an actionable 2-hop rescue candidate.
  singleThreaded.sort(
    (a, b) =>
      Number(Boolean(b.rescueCandidateId)) -
      Number(Boolean(a.rescueCandidateId)),
  )

  return {
    missingProperties,
    invalidProperties,
    brokenLinks,
    singleThreaded,
    totalCount:
      missingProperties.length +
      invalidProperties.length +
      brokenLinks.length +
      singleThreaded.length,
  }
}
