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

export function optionValue<T extends string>(
  options: readonly { value: T }[],
  selected?: T | null,
  fallback = 0,
): T | null {
  if (selected && options.some(({ value }) => value === selected)) return selected
  return options[fallback]?.value ?? options[0]?.value ?? null
}

export function countNodeTypes(nodes: MindMapDocument['nodes']) {
  const counts = new Map<NodeType, number>()
  for (const { type } of nodes) counts.set(type, (counts.get(type) ?? 0) + 1)
  return counts
}

/** Keep configured types first, followed by any unregistered types in document order. */
export function entityEntries(
  doc: MindMapDocument,
  counts: ReadonlyMap<NodeType, number>,
  includeUnknown: boolean,
) {
  const types = doc.entityTypes ?? []
  const entries = types.map(({ type, label }) => ({ type, label, count: counts.get(type) ?? 0 }))
  if (includeUnknown) {
    const known = new Set(types.map(({ type }) => type))
    for (const [type, count] of counts) {
      if (isEntityNodeType(type) && !known.has(type))
        entries.push({ type, count, label: getEntityTypeLabel(doc, type) })
    }
  }
  return entries
}

export function entityOptions(doc: MindMapDocument, includeUnknown = false) {
  return entityEntries(doc, countNodeTypes(doc.nodes), includeUnknown).map(({ type, label, count }) => ({
    value: type,
    label: `${label} (${count})`,
  }))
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

export function getEntityTypes(document: MindMapDocument): EntityNodeType[] {
  const types = new Set(document.entityTypes?.map(({ type }) => type))
  for (const { type } of document.nodes) if (isEntityNodeType(type)) types.add(type)
  return [...types]
}

type PropertyStat = ReturnType<typeof getTypePropertyStats>[number]

/** Rank the best axis across types, with document order breaking ties. */
function axisRank(stat: PropertyStat, timeline: boolean) {
  const count = stat.distinctValues.length
  if (timeline) {
    if (/year|date|quarter|month|released/i.test(stat.key)) return 0
    return stat.isNumeric && count >= 2 ? 1 : 2
  }
  if (/^(stage|tier|status|segment|category|role|phase)$/i.test(stat.key)) return 0
  return !stat.isCurrency && count >= 2 && count <= 10 ? 1 : 2
}

export function getDefaultAxisSelection(doc: MindMapDocument, timeline: boolean, scope?: EntityNodeType) {
  const types = scope ? [scope] : getEntityTypes(doc)
  if (!types.length) return null
  let best = { entityType: types[0], propertyKey: '' }
  let rank = Infinity
  for (const entityType of types) {
    for (const stat of getTypePropertyStats(doc, entityType)) {
      let score = axisRank(stat, timeline)
      // A timeline for a specific type also prefers single-valued numeric fields.
      if (scope && timeline && score === 2 && !stat.isNumeric) score++
      if (score >= rank) continue
      best = { entityType, propertyKey: stat.key }
      if (score === 0) return best
      rank = score
    }
  }
  return best
}

export function groupingKeys(doc: MindMapDocument, type: EntityNodeType) {
  return getTypePropertyStats(doc, type)
    .filter((s) => !s.isCurrency && s.distinctValues.length >= 2 && s.distinctValues.length <= 12)
    .map((s) => s.key)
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
  const keys = new Set(getTypePropertyStats(doc, entityType).map(({ key }) => key))
  const typeById = new Map(doc.nodes.map(({ id, type }) => [id, type]))
  const adj = new Map<string, string[]>()
  const link = (a: string, b: string) => {
    const neighbors = adj.get(a)
    if (neighbors) neighbors.push(b)
    else adj.set(a, [b])
  }
  for (const { from, to } of doc.edges) {
    link(from.nodeId, to.nodeId)
    link(to.nodeId, from.nodeId)
  }

  // Preserve first discovery order across seeds, then direct and second-hop neighbors.
  const neighborTypes = new Set<EntityNodeType>()
  function visit(id: string) {
    const type = typeById.get(id)
    if (type && isEntityNodeType(type) && type !== entityType) neighborTypes.add(type)
  }
  for (const node of doc.nodes) {
    if (node.type !== entityType) continue
    const direct = new Set(adj.get(node.id))
    direct.forEach(visit)
    for (const id of direct) adj.get(id)?.forEach(visit)
  }

  for (const nbrType of neighborTypes) {
    const typeLabel = getEntityTypeLabel(doc, nbrType)
    for (const key of groupingKeys(doc, nbrType).slice(0, 4)) keys.add(`${typeLabel}.${key}`)
  }
  return Array.from(keys, (value) => ({ value, label: value }))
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

  const relations = [
    ['Company', 'Product', 2],
    ['Service', 'Database', 1],
    ['Concept', 'Dataset', 2],
  ] as const
  for (const [row, column, maxHops] of relations) {
    const rowType = findTypeBySlugOrLabel(doc, row)
    const colType = findTypeBySlugOrLabel(doc, column)
    if (rowType && colType) {
      presets.push({
        id: `${row}-${column}`.toLowerCase(),
        label: `${row} × ${column}`,
        mode: 'relation-matrix',
        rowType,
        colType,
        maxHops,
      })
    }
  }

  return presets
}

export function neighborIds(doc: MindMapDocument, id: string) {
  const ids = new Set<string>()
  for (const { from, to } of doc.edges) {
    if (from.nodeId === id) ids.add(to.nodeId)
    else if (to.nodeId === id) ids.add(from.nodeId)
  }
  return ids
}

/** Filters and ranks candidate target nodes for Magnetic Summon Strip. */
export function getSummonCandidates(doc: MindMapDocument, summon: SummonState): MindMapNode[] {
  const connected = neighborIds(doc, summon.sourceId)
  connected.add(summon.sourceId)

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
