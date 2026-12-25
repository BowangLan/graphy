import {
  isEntityNode,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapEdge,
  type MindMapNode,
} from '../model'
import { getEntityTypeConfig } from '../node-types'
import {
  formatAggValue,
  getEntityProperty,
  getTypePropertyStats,
  parsePropertyNumber,
} from './properties'

const STAGE_ORDER = [
  'discovery',
  'qualification',
  'proposal',
  'negotiation',
  'commit',
  'closed won',
  'closed lost',
]

const MUTATING_VERBS = new Set([
  'WRITES',
  'UPDATES',
  'DELETES',
  'MUTATES',
  'MODIFIES',
])

const CONTRAST_VERBS = new Set([
  'CONTRASTED_ON',
  'BLOCKS',
  'CONFLICTS_WITH',
  'DEPRECATED_BY',
])

export type CardGridBucket = {
  key: string
  label: string
  nodeIds: string[]
  aggregateText?: string
}

export type CardGridData = {
  entityType: EntityNodeType
  colKey: string
  rowKey: string
  cols: CardGridBucket[]
  rows: CardGridBucket[]
  /** Keyed by `${rowKey}::${colKey}`. */
  cells: Map<string, string[]>
  grandTotalText?: string
  aggPropertyKey?: string
}

export type RelationMatrixCell = {
  label: string
  isMutating: boolean
  isContrast: boolean
  edgeIds: string[]
  count: number
  arrSum?: number
}

export type RelationMatrixData = {
  rowType: EntityNodeType
  colType: EntityNodeType
  rows: MindMapNode[]
  cols: MindMapNode[]
  /** Keyed by `${rowNode.id}::${colNode.id}`. */
  cells: Map<string, RelationMatrixCell>
}

function resolveEntityTypeByToken(
  doc: MindMapDocument,
  token: string,
): EntityNodeType | null {
  const lower = token.trim().toLowerCase()
  for (const config of doc.entityTypes ?? []) {
    if (
      config.type.toLowerCase() === lower ||
      config.label.toLowerCase() === lower ||
      config.type.slice('entity:'.length).toLowerCase() === lower
    ) {
      return config.type
    }
  }
  for (const node of doc.nodes) {
    if (!isEntityNode(node)) continue
    const slug = node.type.slice('entity:'.length).toLowerCase()
    if (node.type.toLowerCase() === lower || slug === lower) {
      return node.type
    }
  }
  return null
}

function buildUndirectedAdj(doc: MindMapDocument): Map<string, string[]> {
  const adj = new Map<string, string[]>()
  const push = (a: string, b: string) => {
    let list = adj.get(a)
    if (!list) {
      list = []
      adj.set(a, list)
    }
    list.push(b)
  }
  for (const edge of doc.edges) {
    push(edge.from.nodeId, edge.to.nodeId)
    push(edge.to.nodeId, edge.from.nodeId)
  }
  return adj
}

function resolveAxisValue(
  doc: MindMapDocument,
  node: MindMapNode,
  keySpec: string,
  nodeById: Map<string, MindMapNode>,
  adj: Map<string, string[]>,
): string {
  const dotIndex = keySpec.indexOf('.')
  if (dotIndex === -1) {
    return getEntityProperty(node, keySpec)?.trim() || 'Unset'
  }

  const targetSpec = keySpec.slice(0, dotIndex)
  const propKey = keySpec.slice(dotIndex + 1)
  const targetType = resolveEntityTypeByToken(doc, targetSpec)
  if (!targetType || !propKey) return 'Unset'

  // BFS up to 2 hops undirected to find the nearest neighbor of `targetType`.
  const visited = new Set<string>([node.id])
  let frontier: string[] = [node.id]
  for (let hop = 0; hop < 2; hop += 1) {
    const nextFrontier: string[] = []
    for (const currId of frontier) {
      for (const nextId of adj.get(currId) ?? []) {
        if (visited.has(nextId)) continue
        visited.add(nextId)
        const candidate = nodeById.get(nextId)
        if (candidate && candidate.type === targetType) {
          const val = getEntityProperty(candidate, propKey)?.trim()
          if (val) return val
        }
        nextFrontier.push(nextId)
      }
    }
    frontier = nextFrontier
  }

  return 'Unset'
}

export function sortAxisLabels(values: readonly string[], keySpec: string): string[] {
  const propKey = keySpec.includes('.')
    ? keySpec.slice(keySpec.indexOf('.') + 1)
    : keySpec
  const lowerKey = propKey.toLowerCase()
  const nonUnset = values.filter((v) => v !== 'Unset')
  const hasUnset = nonUnset.length < values.length

  const allNumeric =
    nonUnset.length > 0 &&
    nonUnset.every((v) => parsePropertyNumber(v) !== null)

  let sorted: string[]
  if (allNumeric) {
    sorted = [...nonUnset].sort(
      (a, b) => (parsePropertyNumber(a) ?? 0) - (parsePropertyNumber(b) ?? 0),
    )
  } else if (lowerKey === 'stage') {
    sorted = [...nonUnset].sort((a, b) => {
      const ia = STAGE_ORDER.indexOf(a.toLowerCase())
      const ib = STAGE_ORDER.indexOf(b.toLowerCase())
      if (ia !== -1 && ib !== -1) return ia - ib
      if (ia !== -1) return -1
      if (ib !== -1) return 1
      return a.localeCompare(b)
    })
  } else {
    sorted = [...nonUnset].sort((a, b) => a.localeCompare(b))
  }

  if (hasUnset) sorted.push('Unset')
  return sorted
}

function summarizeNodes(
  nodes: readonly MindMapNode[],
  aggKey?: string,
): string | undefined {
  if (!aggKey || nodes.length === 0) return undefined
  let sum = 0
  let count = 0
  let sampleRaw: string | undefined
  for (const node of nodes) {
    const raw = getEntityProperty(node, aggKey)
    if (raw === undefined) continue
    const parsed = parsePropertyNumber(raw)
    if (parsed === null) continue
    if (sampleRaw === undefined) sampleRaw = raw
    sum += parsed
    count += 1
  }
  return count > 0 ? formatAggValue(sum, sampleRaw) : undefined
}

/**
 * Pivots nodes of `entityType` into a 2D card grid by `colKey` and `rowKey`.
 * Both keys support direct properties (e.g. `stage`) and 2-hop dot notation
 * (e.g. `Company.segment`).
 */
export function computeCardGridData(
  doc: MindMapDocument,
  entityType: EntityNodeType,
  colKey: string,
  rowKey: string,
): CardGridData {
  const nodes = doc.nodes.filter(
    (node) => isEntityNode(node) && node.type === entityType,
  )
  const nodeById = new Map(doc.nodes.map((node) => [node.id, node]))
  const adj = buildUndirectedAdj(doc)

  const stats = getTypePropertyStats(doc, entityType)
  const aggStat =
    stats.find((s) => s.isCurrency && s.key !== colKey && s.key !== rowKey) ??
    stats.find(
      (s) =>
        s.isNumeric &&
        s.coverage >= 0.5 &&
        s.key !== colKey &&
        s.key !== rowKey &&
        s.key.toLowerCase() !== 'year',
    )
  const aggPropertyKey = aggStat?.key

  const colBuckets = new Map<string, MindMapNode[]>()
  const rowBuckets = new Map<string, MindMapNode[]>()
  const cells = new Map<string, string[]>()

  for (const node of nodes) {
    const colVal = resolveAxisValue(doc, node, colKey, nodeById, adj)
    const rowVal = resolveAxisValue(doc, node, rowKey, nodeById, adj)

    let colList = colBuckets.get(colVal)
    if (!colList) {
      colList = []
      colBuckets.set(colVal, colList)
    }
    colList.push(node)

    let rowList = rowBuckets.get(rowVal)
    if (!rowList) {
      rowList = []
      rowBuckets.set(rowVal, rowList)
    }
    rowList.push(node)

    const cellKey = `${rowVal}::${colVal}`
    let cellList = cells.get(cellKey)
    if (!cellList) {
      cellList = []
      cells.set(cellKey, cellList)
    }
    cellList.push(node.id)
  }

  const orderedColKeys = sortAxisLabels([...colBuckets.keys()], colKey)
  const orderedRowKeys = sortAxisLabels([...rowBuckets.keys()], rowKey)

  const cols: CardGridBucket[] = orderedColKeys.map((key) => {
    const list = colBuckets.get(key) ?? []
    const aggregateText = summarizeNodes(list, aggPropertyKey)
    return {
      key,
      label: key,
      nodeIds: list.map((n) => n.id),
      ...(aggregateText ? { aggregateText } : {}),
    }
  })

  const rows: CardGridBucket[] = orderedRowKeys.map((key) => {
    const list = rowBuckets.get(key) ?? []
    const aggregateText = summarizeNodes(list, aggPropertyKey)
    return {
      key,
      label: key,
      nodeIds: list.map((n) => n.id),
      ...(aggregateText ? { aggregateText } : {}),
    }
  })

  const grandTotalText = summarizeNodes(nodes, aggPropertyKey)

  return {
    entityType,
    colKey,
    rowKey,
    cols,
    rows,
    cells,
    ...(grandTotalText ? { grandTotalText } : {}),
    ...(aggPropertyKey ? { aggPropertyKey } : {}),
  }
}

/**
 * Builds a relation matrix comparing entities of `rowType` against entities of
 * `colType`, capturing direct edges (or 2-hop bridges when `maxHops === 2`),
 * mutation/contrast semantics, and optional deduplicated ARR totals.
 */
export function computeRelationMatrixData(
  doc: MindMapDocument,
  rowType: EntityNodeType,
  colType: EntityNodeType,
  maxHops: 1 | 2 = 1,
): RelationMatrixData {
  const rows = doc.nodes.filter(
    (node) => isEntityNode(node) && node.type === rowType,
  )
  const cols = doc.nodes.filter(
    (node) => isEntityNode(node) && node.type === colType,
  )
  const nodeById = new Map(doc.nodes.map((node) => [node.id, node]))

  const directEdges = new Map<string, MindMapEdge[]>()
  const incidentEdges = new Map<
    string,
    Array<{ neighborId: string; edge: MindMapEdge }>
  >()

  const pushIncident = (
    nodeId: string,
    neighborId: string,
    edge: MindMapEdge,
  ) => {
    let list = incidentEdges.get(nodeId)
    if (!list) {
      list = []
      incidentEdges.set(nodeId, list)
    }
    list.push({ neighborId, edge })
  }

  for (const edge of doc.edges) {
    const a = edge.from.nodeId
    const b = edge.to.nodeId
    pushIncident(a, b, edge)
    pushIncident(b, a, edge)
    for (const key of [`${a}::${b}`, `${b}::${a}`]) {
      let list = directEdges.get(key)
      if (!list) {
        list = []
        directEdges.set(key, list)
      }
      list.push(edge)
    }
  }

  const cells = new Map<string, RelationMatrixCell>()

  for (const rowNode of rows) {
    for (const colNode of cols) {
      if (rowNode.id === colNode.id) continue
      const key = `${rowNode.id}::${colNode.id}`
      const direct = directEdges.get(key)

      if (direct && direct.length > 0) {
        const verbs = [
          ...new Set(
            direct.map((e) => e.label?.trim()).filter((v): v is string => Boolean(v)),
          ),
        ]
        const upperVerbs = verbs.map((v) => v.toUpperCase())
        const isMutating = upperVerbs.some((v) => MUTATING_VERBS.has(v))
        const isContrast = upperVerbs.some((v) => CONTRAST_VERBS.has(v))

        const arrNodes = [rowNode, colNode]
        let arrSum: number | undefined
        for (const candidate of arrNodes) {
          const raw = getEntityProperty(candidate, 'arr')
          const parsed = raw ? parsePropertyNumber(raw) : null
          if (parsed !== null) {
            arrSum = (arrSum ?? 0) + parsed
          }
        }

        cells.set(key, {
          label: verbs.length > 0 ? verbs.join(' / ') : `${direct.length}×`,
          isMutating,
          isContrast,
          edgeIds: direct.map((e) => e.id),
          count: direct.length,
          ...(arrSum !== undefined ? { arrSum } : {}),
        })
        continue
      }

      if (maxHops === 2) {
        const rowNeighbors = incidentEdges.get(rowNode.id) ?? []
        const colNeighborMap = new Map<string, MindMapEdge[]>()
        for (const { neighborId, edge } of incidentEdges.get(colNode.id) ?? []) {
          let list = colNeighborMap.get(neighborId)
          if (!list) {
            list = []
            colNeighborMap.set(neighborId, list)
          }
          list.push(edge)
        }

        const bridgeNodeIds = new Set<string>()
        const bridgeEdgeIds = new Set<string>()
        const bridgeVerbs = new Set<string>()

        for (const { neighborId, edge } of rowNeighbors) {
          const matching = colNeighborMap.get(neighborId)
          if (!matching) continue
          bridgeNodeIds.add(neighborId)
          bridgeEdgeIds.add(edge.id)
          if (edge.label?.trim()) bridgeVerbs.add(edge.label.trim())
          for (const otherEdge of matching) {
            bridgeEdgeIds.add(otherEdge.id)
            if (otherEdge.label?.trim()) bridgeVerbs.add(otherEdge.label.trim())
          }
        }

        if (bridgeNodeIds.size > 0) {
          const upperVerbs = [...bridgeVerbs].map((v) => v.toUpperCase())
          const isMutating = upperVerbs.some((v) => MUTATING_VERBS.has(v))
          const isContrast = upperVerbs.some((v) => CONTRAST_VERBS.has(v))

          let arrSum: number | undefined
          for (const midId of bridgeNodeIds) {
            const midNode = nodeById.get(midId)
            if (!midNode) continue
            const raw = getEntityProperty(midNode, 'arr')
            const parsed = raw ? parsePropertyNumber(raw) : null
            if (parsed !== null) {
              arrSum = (arrSum ?? 0) + parsed
            }
          }

          const firstMid = nodeById.get([...bridgeNodeIds][0])
          const midTypeLabel = firstMid
            ? (getEntityTypeConfig(doc.entityTypes, firstMid.type)?.label ??
              'hop')
            : 'hop'

          cells.set(key, {
            label:
              arrSum !== undefined
                ? formatAggValue(arrSum, '$0')
                : `${bridgeNodeIds.size} ${midTypeLabel}${bridgeNodeIds.size > 1 ? 's' : ''}`,
            isMutating,
            isContrast,
            edgeIds: [...bridgeEdgeIds],
            count: bridgeNodeIds.size,
            ...(arrSum !== undefined ? { arrSum } : {}),
          })
        }
      }
    }
  }

  return { rowType, colType, rows, cols, cells }
}
