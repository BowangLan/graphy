import type { MindMapDocument, MindMapEdge } from '../model'

export type TraversalDirection = 'in' | 'out' | 'both'

export type TraversalResult = {
  nodeIds: Set<string>
  edgeIds: Set<string>
  hopByNodeId: Map<string, number>
}

function normalizeVerbFilter(
  verbFilter?: ReadonlySet<string> | readonly string[],
): Set<string> | null {
  if (!verbFilter) return null
  const normalized = new Set<string>()
  for (const verb of verbFilter) {
    const trimmed = verb.trim().toUpperCase()
    if (trimmed) normalized.add(trimmed)
  }
  return normalized.size > 0 ? normalized : null
}

function edgeMatchesFilter(
  edge: MindMapEdge,
  filter: Set<string> | null,
): boolean {
  if (!filter) return true
  const label = edge.label?.trim().toUpperCase() ?? ''
  return filter.has(label)
}

/**
 * Multi-hop BFS from `seedIds` up to `maxHops`, following edges in `direction`
 * and optionally filtering by normalized relationship labels.
 */
export function getMultiHopNeighborhood(
  doc: MindMapDocument,
  seedIds: Iterable<string>,
  maxHops: number,
  direction: TraversalDirection = 'both',
  verbFilter?: ReadonlySet<string> | readonly string[],
): TraversalResult {
  const existingIds = new Set(doc.nodes.map((node) => node.id))
  const filter = normalizeVerbFilter(verbFilter)

  const nodeIds = new Set<string>()
  const edgeIds = new Set<string>()
  const hopByNodeId = new Map<string, number>()
  const queue: string[] = []

  for (const id of seedIds) {
    if (!existingIds.has(id) || nodeIds.has(id)) continue
    nodeIds.add(id)
    hopByNodeId.set(id, 0)
    queue.push(id)
  }

  if (queue.length === 0) {
    return { nodeIds, edgeIds, hopByNodeId }
  }

  const outEdges = new Map<string, MindMapEdge[]>()
  const inEdges = new Map<string, MindMapEdge[]>()
  for (const edge of doc.edges) {
    if (!edgeMatchesFilter(edge, filter)) continue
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

  // When maxHops === 0, include direct edges connecting two seed nodes.
  if (maxHops <= 0) {
    for (const edge of doc.edges) {
      if (
        edgeMatchesFilter(edge, filter) &&
        nodeIds.has(edge.from.nodeId) &&
        nodeIds.has(edge.to.nodeId)
      ) {
        edgeIds.add(edge.id)
      }
    }
    return { nodeIds, edgeIds, hopByNodeId }
  }

  let head = 0
  while (head < queue.length) {
    const currentId = queue[head++]
    const currentHop = hopByNodeId.get(currentId) ?? 0
    if (currentHop >= maxHops) continue

    const candidates: Array<{ edge: MindMapEdge; nextId: string }> = []
    if (direction === 'out' || direction === 'both') {
      for (const edge of outEdges.get(currentId) ?? []) {
        candidates.push({ edge, nextId: edge.to.nodeId })
      }
    }
    if (direction === 'in' || direction === 'both') {
      for (const edge of inEdges.get(currentId) ?? []) {
        candidates.push({ edge, nextId: edge.from.nodeId })
      }
    }

    for (const { edge, nextId } of candidates) {
      if (!existingIds.has(nextId)) continue
      edgeIds.add(edge.id)
      if (!nodeIds.has(nextId)) {
        nodeIds.add(nextId)
        hopByNodeId.set(nextId, currentHop + 1)
        queue.push(nextId)
      }
    }
  }

  return { nodeIds, edgeIds, hopByNodeId }
}

/**
 * Unbounded recursive BFS tracing either all upstream dependencies (`in`) or
 * all downstream dependents / blast radius (`out`) from `seedId`.
 */
export function traceDirectional(
  doc: MindMapDocument,
  seedId: string,
  direction: 'upstream' | 'downstream',
): TraversalResult {
  return getMultiHopNeighborhood(
    doc,
    [seedId],
    Number.POSITIVE_INFINITY,
    direction === 'upstream' ? 'in' : 'out',
  )
}

/** Selects the entire undirected connected component containing `seedId`. */
export function getConnectedComponent(
  doc: MindMapDocument,
  seedId: string,
): TraversalResult {
  return getMultiHopNeighborhood(
    doc,
    [seedId],
    Number.POSITIVE_INFINITY,
    'both',
  )
}
