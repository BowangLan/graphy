import type { MindMapDocument, MindMapEdge } from '../../../graph/model'
import { getEntityTypeConfig } from '../../../graph/node-types'
import { getNodeDisplayLabel } from '../../../graph/queries'

export type PatchbayNeighborItem = {
  edgeId: string
  neighborId: string
  neighborLabel: string
  neighborTypeLabel: string
}

export type PatchbayVerbGroup = {
  verb: string
  items: PatchbayNeighborItem[]
}

const DEFAULT_VERB = 'CONNECTED'

function groupItems(entries: Array<{ verb: string; item: PatchbayNeighborItem }>): PatchbayVerbGroup[] {
  const map = new Map<string, PatchbayNeighborItem[]>()
  for (const { verb, item } of entries) {
    let list = map.get(verb)
    if (!list) {
      list = []
      map.set(verb, list)
    }
    list.push(item)
  }

  return [...map.entries()]
    .sort(([a], [b]) => {
      if (a === DEFAULT_VERB && b !== DEFAULT_VERB) return 1
      if (b === DEFAULT_VERB && a !== DEFAULT_VERB) return -1
      return a.localeCompare(b)
    })
    .map(([verb, items]) => ({
      verb,
      items: items.sort((a, b) => a.neighborLabel.localeCompare(b.neighborLabel)),
    }))
}

/** Computes incoming and outgoing neighbor rows grouped by edge verb for a node. */
export function computePatchbayRelations(
  doc: MindMapDocument,
  nodeId: string,
): {
  incoming: PatchbayVerbGroup[]
  outgoing: PatchbayVerbGroup[]
} {
  const nodeById = new Map(doc.nodes.map((node) => [node.id, node]))
  const incomingEntries: Array<{ verb: string; item: PatchbayNeighborItem }> = []
  const outgoingEntries: Array<{ verb: string; item: PatchbayNeighborItem }> = []

  const add = (entries: typeof incomingEntries, edge: MindMapEdge, neighborId: string) => {
    const neighbor = nodeById.get(neighborId)
    if (!neighbor) return
    const type = getEntityTypeConfig(doc.entityTypes, neighbor.type)
    entries.push({
      verb: edge.label?.trim().toUpperCase() || DEFAULT_VERB,
      item: {
        edgeId: edge.id,
        neighborId,
        neighborLabel: getNodeDisplayLabel(neighbor) || 'Untitled',
        neighborTypeLabel: type?.label ?? (neighbor.type === 'text' ? 'Note' : 'Entity'),
      },
    })
  }
  for (const edge of doc.edges) {
    if (edge.to.nodeId === nodeId) add(incomingEntries, edge, edge.from.nodeId)
    if (edge.from.nodeId === nodeId) add(outgoingEntries, edge, edge.to.nodeId)
  }

  return {
    incoming: groupItems(incomingEntries),
    outgoing: groupItems(outgoingEntries),
  }
}
