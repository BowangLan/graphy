import type { MindMapDocument, MindMapEdge } from '../model'
import { getMultiHopNeighborhood } from './traversal'

export type GraphPath = {
  nodeIds: string[]
  edgeIds: string[]
}

export type SharedNeighborsResult = {
  sharedIds: Set<string>
  uniqueBySeed: Map<string, Set<string>>
  edgeIds: Set<string>
}

function buildAdjacency(
  doc: MindMapDocument,
  directed: boolean,
): Map<string, Array<{ nextId: string; edge: MindMapEdge }>> {
  const adj = new Map<string, Array<{ nextId: string; edge: MindMapEdge }>>()
  const push = (fromId: string, nextId: string, edge: MindMapEdge) => {
    let list = adj.get(fromId)
    if (!list) {
      list = []
      adj.set(fromId, list)
    }
    list.push({ nextId, edge })
  }
  for (const edge of doc.edges) {
    push(edge.from.nodeId, edge.to.nodeId, edge)
    if (!directed) {
      push(edge.to.nodeId, edge.from.nodeId, edge)
    }
  }
  return adj
}

/** Finds a shortest path between `fromId` and `toId` using BFS. */
export function findShortestPath(
  doc: MindMapDocument,
  fromId: string,
  toId: string,
  directed = false,
): GraphPath | null {
  const existing = new Set(doc.nodes.map((node) => node.id))
  if (!existing.has(fromId) || !existing.has(toId)) return null
  if (fromId === toId) return { nodeIds: [fromId], edgeIds: [] }

  const adj = buildAdjacency(doc, directed)
  const visited = new Set<string>([fromId])
  const prev = new Map<string, { prevId: string; edgeId: string }>()
  const queue: string[] = [fromId]

  let head = 0
  while (head < queue.length) {
    const current = queue[head++]
    for (const { nextId, edge } of adj.get(current) ?? []) {
      if (visited.has(nextId) || !existing.has(nextId)) continue
      visited.add(nextId)
      prev.set(nextId, { prevId: current, edgeId: edge.id })
      if (nextId === toId) {
        const nodeIds: string[] = [toId]
        const edgeIds: string[] = []
        let cursor = toId
        while (cursor !== fromId) {
          const step = prev.get(cursor)!
          edgeIds.push(step.edgeId)
          nodeIds.push(step.prevId)
          cursor = step.prevId
        }
        nodeIds.reverse()
        edgeIds.reverse()
        return { nodeIds, edgeIds }
      }
      queue.push(nextId)
    }
  }

  return null
}

/**
 * Finds simple paths between `fromId` and `toId`, ordered shortest-first via
 * breadth-first path expansion up to `maxHops` and `maxPaths`.
 */
export function findAllSimplePaths(
  doc: MindMapDocument,
  fromId: string,
  toId: string,
  options?: { maxHops?: number; directed?: boolean; maxPaths?: number },
): GraphPath[] {
  const maxHops = options?.maxHops ?? 6
  const directed = options?.directed ?? false
  const maxPaths = options?.maxPaths ?? 12

  const existing = new Set(doc.nodes.map((node) => node.id))
  if (!existing.has(fromId) || !existing.has(toId) || maxPaths <= 0) return []
  if (fromId === toId) return [{ nodeIds: [fromId], edgeIds: [] }]

  const adj = buildAdjacency(doc, directed)
  const results: GraphPath[] = []

  type PartialPath = {
    nodeIds: string[]
    edgeIds: string[]
    visited: Set<string>
  }

  const queue: PartialPath[] = [
    { nodeIds: [fromId], edgeIds: [], visited: new Set([fromId]) },
  ]
  const MAX_STATES = 15_000
  let explored = 0
  let head = 0

  while (
    head < queue.length &&
    results.length < maxPaths &&
    explored < MAX_STATES
  ) {
    const state = queue[head++]
    explored += 1
    if (state.edgeIds.length >= maxHops) continue

    const current = state.nodeIds[state.nodeIds.length - 1]
    for (const { nextId, edge } of adj.get(current) ?? []) {
      if (!existing.has(nextId) || state.visited.has(nextId)) continue

      const nextNodeIds = [...state.nodeIds, nextId]
      const nextEdgeIds = [...state.edgeIds, edge.id]

      if (nextId === toId) {
        results.push({ nodeIds: nextNodeIds, edgeIds: nextEdgeIds })
        if (results.length >= maxPaths) break
        continue
      }

      if (nextEdgeIds.length < maxHops) {
        const nextVisited = new Set(state.visited)
        nextVisited.add(nextId)
        queue.push({
          nodeIds: nextNodeIds,
          edgeIds: nextEdgeIds,
          visited: nextVisited,
        })
      }
    }
  }

  return results
}

/**
 * Compares neighborhoods of `nodeIds` up to `depth` hops, partitioning
 * non-seed neighbors into `sharedIds` (reached by >= 2 seeds) and
 * `uniqueBySeed` (reached by exactly one seed).
 */
export function findSharedNeighbors(
  doc: MindMapDocument,
  nodeIds: readonly string[],
  depth: 1 | 2 = 1,
): SharedNeighborsResult {
  const existing = new Set(doc.nodes.map((node) => node.id))
  const validSeeds = [...new Set(nodeIds.filter((id) => existing.has(id)))]
  const seedSet = new Set(validSeeds)

  const uniqueBySeed = new Map<string, Set<string>>(
    validSeeds.map((id) => [id, new Set<string>()]),
  )
  const sharedIds = new Set<string>()
  const edgeIds = new Set<string>()

  if (validSeeds.length === 0) {
    return { sharedIds, uniqueBySeed, edgeIds }
  }

  const perSeedNeighborhood = new Map<
    string,
    ReturnType<typeof getMultiHopNeighborhood>
  >()
  const ownersByNeighbor = new Map<string, string[]>()

  for (const seedId of validSeeds) {
    const neighborhood = getMultiHopNeighborhood(doc, [seedId], depth, 'both')
    perSeedNeighborhood.set(seedId, neighborhood)
    for (const id of neighborhood.nodeIds) {
      if (seedSet.has(id)) continue
      let owners = ownersByNeighbor.get(id)
      if (!owners) {
        owners = []
        ownersByNeighbor.set(id, owners)
      }
      owners.push(seedId)
    }
  }

  for (const [neighborId, owners] of ownersByNeighbor) {
    if (owners.length >= 2) {
      sharedIds.add(neighborId)
    } else if (owners.length === 1) {
      uniqueBySeed.get(owners[0])?.add(neighborId)
    }
  }

  const activeIds = new Set<string>([...seedSet, ...sharedIds])
  for (const set of uniqueBySeed.values()) {
    for (const id of set) activeIds.add(id)
  }

  for (const neighborhood of perSeedNeighborhood.values()) {
    for (const edgeId of neighborhood.edgeIds) {
      const edge = doc.edges.find((candidate) => candidate.id === edgeId)
      if (
        edge &&
        activeIds.has(edge.from.nodeId) &&
        activeIds.has(edge.to.nodeId)
      ) {
        edgeIds.add(edgeId)
      }
    }
  }

  return { sharedIds, uniqueBySeed, edgeIds }
}
