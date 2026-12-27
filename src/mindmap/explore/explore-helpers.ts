import type { PivotMatrixConfig } from '../../graph/layouts'
import {
  isEntityNode,
  isEntityNodeType,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapNode,
  type NodeType,
} from '../../graph/model'
import { getEntityTypeConfig } from '../../graph/node-types'
import {
  findAllSimplePaths,
  getEntityProperty,
  getNodeDisplayLabel,
  getTypePropertyStats,
  type QueryToken,
  type TopologyLensId,
} from '../../graph/queries'
import type { ExploreState, ExploreMode, CurtainMode, SummonState } from '../state/explore'

export function countRibbonPaths(
  doc: MindMapDocument,
  mode: ExploreMode,
  {
    applyViewFilterInInspection,
    hiddenTypes,
    revealOverrideNodeIds,
    hiddenEdgeLabels,
  }: Pick<
    ExploreState,
    'applyViewFilterInInspection' | 'hiddenTypes' | 'revealOverrideNodeIds' | 'hiddenEdgeLabels'
  >,
) {
  if (mode?.kind !== 'ribbon' || mode.mode !== 'paths' || mode.seedIds.length < 2) return 0
  const filtered =
    applyViewFilterInInspection && (hiddenTypes.size || hiddenEdgeLabels.size)
      ? {
          ...doc,
          nodes: doc.nodes.filter((node) => !hiddenTypes.has(node.type) || revealOverrideNodeIds.has(node.id)),
          edges: doc.edges.filter((edge) => !hiddenEdgeLabels.has(edge.label ?? '')),
        }
      : doc
  return findAllSimplePaths(filtered, mode.seedIds[0], mode.seedIds[1], {
    maxHops: mode.maxHops,
    directed: mode.directed,
  }).length
}

export function findPairEdge(doc: MindMapDocument, a: string, b: string) {
  return doc.edges.find(
    ({ from, to }) => (from.nodeId === a && to.nodeId === b) || (from.nodeId === b && to.nodeId === a),
  )
}

export function entityOptions(doc: MindMapDocument, includeUnknown = false) {
  const counts = new Map<EntityNodeType, number>()
  const types = doc.entityTypes ?? []
  for (const node of doc.nodes) {
    if (isEntityNode(node)) counts.set(node.type, (counts.get(node.type) ?? 0) + 1)
  }
  const options = types.map(({ type, label }) => ({
    value: type,
    label: `${label} (${counts.get(type) ?? 0})`,
  }))
  if (includeUnknown) {
    for (const [value, count] of counts) {
      if (!types.some((t) => t.type === value)) {
        options.push({ value, label: `${getEntityTypeLabel(doc, value)} (${count})` })
      }
    }
  }
  return options
}

export function axisProperties(doc: MindMapDocument, type: EntityNodeType, timeline: boolean) {
  const stats = getTypePropertyStats(doc, type)
  if (!timeline) return stats
  const date = /year|date|quarter|month|released/i
  return [...stats].sort(
    (a, b) =>
      Number(date.test(b.key)) - Number(date.test(a.key)) ||
      Number(b.isNumeric) - Number(a.isNumeric) ||
      b.coverage - a.coverage,
  )
}

export type LensMeta = {
  id: TopologyLensId
  label: string
  description: string
}

export const LENS_ITEMS: readonly LensMeta[] = [
  {
    id: 'hubs',
    label: 'Hubs',
    description: 'High-degree connector nodes',
  },
  {
    id: 'shared-writers',
    label: 'Shared Writers',
    description: 'Targets with multiple incoming writers',
  },
  {
    id: 'single-threaded',
    label: 'Single-Threaded',
    description: 'Entities with only one incoming link',
  },
  {
    id: 'no-incoming',
    label: 'No Incoming',
    description: 'Root nodes with zero incoming edges',
  },
  {
    id: 'no-outgoing',
    label: 'No Outgoing',
    description: 'Leaf nodes with zero outgoing edges',
  },
  {
    id: 'isolated',
    label: 'Isolated',
    description: 'Nodes with no connections',
  },
]

export const LENS_LABELS: Record<TopologyLensId, string> = {
  hubs: 'Hubs',
  'shared-writers': 'Shared Writers',
  'single-threaded': 'Single-Threaded',
  'no-incoming': 'No Incoming',
  'no-outgoing': 'No Outgoing',
  isolated: 'Isolated',
}

export const CURTAIN_OPTIONS: readonly {
  value: CurtainMode
  label: string
  hint: string
}[] = [
  { value: 'auto', label: 'Auto', hint: 'Quiet above 24 edges' },
  { value: 'quiet', label: 'Quiet', hint: 'Dim idle edges' },
  { value: 'stubs', label: 'Stubs', hint: 'Short port stubs only' },
  { value: 'all', label: 'All', hint: 'Show every edge' },
]

export function getEntityTypeLabel(doc: MindMapDocument, type: NodeType): string {
  if (!isEntityNodeType(type)) return 'Text'
  return getEntityTypeConfig(doc.entityTypes, type)?.label ?? type.slice('entity:'.length)
}

export function formatQueryToken(token: QueryToken): string {
  switch (token.kind) {
    case 'type':
      return `type:${token.value}`
    case 'rel':
      return `rel:${token.value}`
    case 'degree':
      return `${token.dir === 'any' ? 'deg' : token.dir}${token.op}${token.value}`
    case 'prop':
      return `${token.key}${token.op}${token.value.includes(' ') ? `"${token.value}"` : token.value}`
    case 'text':
      return token.value
  }
}

export function removeQueryTokenAt(tokens: readonly QueryToken[], index: number): string {
  return tokens
    .filter((_, i) => i !== index)
    .map(formatQueryToken)
    .join(' ')
}

export function getMatchedPropertyHint(node: MindMapNode, tokens: readonly QueryToken[]): string | null {
  if (!isEntityNode(node)) return null

  for (const token of tokens) {
    if (token.kind === 'prop') {
      const value = getEntityProperty(node, token.key)
      if (value !== undefined) return `${token.key}: ${value}`
    }
  }

  for (const token of tokens) {
    if (token.kind === 'text') {
      const needle = token.value.trim().toLowerCase()
      if (!needle) continue
      const matched = node.data.properties.find(
        (prop) => prop.key.toLowerCase().includes(needle) || prop.value.toLowerCase().includes(needle),
      )
      if (matched) return `${matched.key}: ${matched.value}`
    }
  }

  const first = node.data.properties[0]
  return first ? `${first.key}: ${first.value}` : null
}

export function getDefaultAxisSelection(
  doc: MindMapDocument,
  isTimeline: boolean,
): { entityType: EntityNodeType; propertyKey: string } | null {
  const types = (doc.entityTypes ?? []).map((entry) => entry.type)
  const fallbackTypes: EntityNodeType[] = []
  for (const node of doc.nodes) {
    if (isEntityNode(node) && !types.includes(node.type)) {
      if (!fallbackTypes.includes(node.type)) fallbackTypes.push(node.type)
    }
  }
  const allTypes = [...types, ...fallbackTypes]
  if (allTypes.length === 0) return null

  if (isTimeline) {
    // Prefer a type with a `year` or date-like numeric property (e.g. Paper · year).
    for (const type of allTypes) {
      const stats = getTypePropertyStats(doc, type)
      const yearStat = stats.find((s) => /year|date|quarter|month|released/i.test(s.key))
      if (yearStat) return { entityType: type, propertyKey: yearStat.key }
    }
    for (const type of allTypes) {
      const stats = getTypePropertyStats(doc, type)
      const numeric = stats.find((s) => s.isNumeric && s.distinctValues.length >= 2)
      if (numeric) return { entityType: type, propertyKey: numeric.key }
    }
  } else {
    // Prefer categorical grouping keys (stage, tier, status, segment, category).
    for (const type of allTypes) {
      const stats = getTypePropertyStats(doc, type)
      const stageStat = stats.find((s) => /^(stage|tier|status|segment|category|role|phase)$/i.test(s.key))
      if (stageStat) return { entityType: type, propertyKey: stageStat.key }
    }
    for (const type of allTypes) {
      const stats = getTypePropertyStats(doc, type)
      const categorical = stats.find(
        (s) => !s.isCurrency && s.distinctValues.length >= 2 && s.distinctValues.length <= 10,
      )
      if (categorical) return { entityType: type, propertyKey: categorical.key }
    }
  }

  for (const type of allTypes) {
    const stats = getTypePropertyStats(doc, type)
    if (stats.length > 0) return { entityType: type, propertyKey: stats[0].key }
  }

  return { entityType: allTypes[0], propertyKey: '' }
}

export type AxisKeyOption = {
  value: string
  label: string
}

/**
 * Returns direct property keys and 1–2 hop neighbor dot-notation keys
 * (e.g. `Company.segment`) for Card Grid pivot axes.
 */
export function getDotPropertyOptions(doc: MindMapDocument, entityType: EntityNodeType): AxisKeyOption[] {
  const options: AxisKeyOption[] = []
  const seen = new Set<string>()

  for (const stat of getTypePropertyStats(doc, entityType)) {
    if (seen.has(stat.key)) continue
    seen.add(stat.key)
    options.push({ value: stat.key, label: stat.key })
  }

  // Discover neighbor entity types reachable within 2 hops from `entityType`.
  const nodeById = new Map(doc.nodes.map((n) => [n.id, n]))
  const adj = new Map<string, string[]>()
  for (const edge of doc.edges) {
    let a = adj.get(edge.from.nodeId)
    if (!a) {
      a = []
      adj.set(edge.from.nodeId, a)
    }
    a.push(edge.to.nodeId)
    let b = adj.get(edge.to.nodeId)
    if (!b) {
      b = []
      adj.set(edge.to.nodeId, b)
    }
    b.push(edge.from.nodeId)
  }

  const neighborTypes = new Set<EntityNodeType>()
  const seeds = doc.nodes.filter((node) => isEntityNode(node) && node.type === entityType)
  for (const seed of seeds) {
    const visited = new Set<string>([seed.id])
    let frontier = [seed.id]
    for (let hop = 0; hop < 2; hop += 1) {
      const next: string[] = []
      for (const curr of frontier) {
        for (const nbrId of adj.get(curr) ?? []) {
          if (visited.has(nbrId)) continue
          visited.add(nbrId)
          const nbr = nodeById.get(nbrId)
          if (nbr && isEntityNode(nbr) && nbr.type !== entityType) {
            neighborTypes.add(nbr.type)
          }
          next.push(nbrId)
        }
      }
      frontier = next
    }
  }

  for (const nbrType of neighborTypes) {
    const typeLabel = getEntityTypeLabel(doc, nbrType)
    const stats = getTypePropertyStats(doc, nbrType).filter(
      (s) => !s.isCurrency && s.distinctValues.length >= 2 && s.distinctValues.length <= 12,
    )
    for (const stat of stats.slice(0, 4)) {
      const dotKey = `${typeLabel}.${stat.key}`
      if (seen.has(dotKey)) continue
      seen.add(dotKey)
      options.push({ value: dotKey, label: dotKey })
    }
  }

  return options
}

export type PivotPreset = PivotMatrixConfig & { id: string; label: string }

function findTypeBySlugOrLabel(doc: MindMapDocument, needle: string): EntityNodeType | null {
  const lower = needle.toLowerCase()
  for (const config of doc.entityTypes ?? []) {
    if (config.label.toLowerCase() === lower || config.type.slice('entity:'.length).toLowerCase() === lower) {
      return config.type
    }
  }
  return null
}

/** Builds domain-aware 1-click Pivot Matrix presets matching the current graph schema. */
export function getPivotPresets(doc: MindMapDocument): PivotPreset[] {
  const presets: PivotPreset[] = []

  const dealType = findTypeBySlugOrLabel(doc, 'deal')
  const companyType = findTypeBySlugOrLabel(doc, 'company')
  const productType = findTypeBySlugOrLabel(doc, 'product')
  const serviceType = findTypeBySlugOrLabel(doc, 'service')
  const databaseType = findTypeBySlugOrLabel(doc, 'database')
  const conceptType = findTypeBySlugOrLabel(doc, 'concept')
  const datasetType = findTypeBySlugOrLabel(doc, 'dataset')

  if (dealType && companyType) {
    const dealStats = getTypePropertyStats(doc, dealType)
    const companyStats = getTypePropertyStats(doc, companyType)
    if (
      dealStats.some((s) => s.key.toLowerCase() === 'stage') &&
      companyStats.some((s) => s.key.toLowerCase() === 'segment')
    ) {
      const companyLabel = getEntityTypeLabel(doc, companyType)
      presets.push({
        id: 'deal-stage-segment',
        label: `Deal: stage × ${companyLabel}.segment`,
        mode: 'card-grid',
        entityType: dealType,
        colKey: 'stage',
        rowKey: `${companyLabel}.segment`,
      })
    }
  }

  if (companyType && productType) {
    presets.push({
      id: 'company-product',
      label: 'Company × Product',
      mode: 'relation-matrix',
      rowType: companyType,
      colType: productType,
      maxHops: 2,
    })
  }

  if (serviceType && databaseType) {
    presets.push({
      id: 'service-database',
      label: 'Service × Database',
      mode: 'relation-matrix',
      rowType: serviceType,
      colType: databaseType,
      maxHops: 1,
    })
  }

  if (conceptType && datasetType) {
    presets.push({
      id: 'concept-dataset',
      label: 'Concept × Dataset',
      mode: 'relation-matrix',
      rowType: conceptType,
      colType: datasetType,
      maxHops: 2,
    })
  }

  return presets
}

/** Filters and ranks candidate target nodes for Magnetic Summon Strip. */
export function getSummonCandidates(doc: MindMapDocument, summon: SummonState): MindMapNode[] {
  const connected = new Set<string>([summon.sourceId])
  for (const edge of doc.edges) {
    if (edge.from.nodeId === summon.sourceId) connected.add(edge.to.nodeId)
    if (edge.to.nodeId === summon.sourceId) connected.add(edge.from.nodeId)
  }

  const needle = summon.query.trim().toLowerCase()
  const candidates = doc.nodes.filter((node) => {
    if (connected.has(node.id)) return false
    if (!needle) return true
    const label = getNodeDisplayLabel(node).toLowerCase()
    if (label.includes(needle)) return true
    const typeLabel = getEntityTypeLabel(doc, node.type).toLowerCase()
    if (typeLabel.includes(needle)) return true
    if (isEntityNode(node)) {
      return node.data.properties.some(
        (prop) => prop.key.toLowerCase().includes(needle) || prop.value.toLowerCase().includes(needle),
      )
    }
    return false
  })

  if (!needle) return candidates.slice(0, 8)

  return candidates
    .sort((a, b) => {
      const al = getNodeDisplayLabel(a).toLowerCase()
      const bl = getNodeDisplayLabel(b).toLowerCase()
      const aStarts = al.startsWith(needle) ? 0 : 1
      const bStarts = bl.startsWith(needle) ? 0 : 1
      if (aStarts !== bStarts) return aStarts - bStarts
      return al.localeCompare(bl)
    })
    .slice(0, 8)
}
