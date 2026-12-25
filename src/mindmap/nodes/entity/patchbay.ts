import type { MindMapDocument } from '../../../graph/model'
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

function groupItems(
  entries: Array<{ verb: string; item: PatchbayNeighborItem }>,
): PatchbayVerbGroup[] {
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
      items: items.sort((a, b) =>
        a.neighborLabel.localeCompare(b.neighborLabel),
      ),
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

  for (const edge of doc.edges) {
    const verb = edge.label?.trim().toUpperCase() || DEFAULT_VERB

    if (edge.to.nodeId === nodeId) {
      const neighbor = nodeById.get(edge.from.nodeId)
      if (!neighbor) continue
      const typeConfig = getEntityTypeConfig(doc.entityTypes, neighbor.type)
      incomingEntries.push({
        verb,
        item: {
          edgeId: edge.id,
          neighborId: neighbor.id,
          neighborLabel: getNodeDisplayLabel(neighbor) || 'Untitled',
          neighborTypeLabel:
            typeConfig?.label ?? (neighbor.type === 'text' ? 'Note' : 'Entity'),
        },
      })
    }

    if (edge.from.nodeId === nodeId) {
      const neighbor = nodeById.get(edge.to.nodeId)
      if (!neighbor) continue
      const typeConfig = getEntityTypeConfig(doc.entityTypes, neighbor.type)
      outgoingEntries.push({
        verb,
        item: {
          edgeId: edge.id,
          neighborId: neighbor.id,
          neighborLabel: getNodeDisplayLabel(neighbor) || 'Untitled',
          neighborTypeLabel:
            typeConfig?.label ?? (neighbor.type === 'text' ? 'Note' : 'Entity'),
        },
      })
    }
  }

  return {
    incoming: groupItems(incomingEntries),
    outgoing: groupItems(outgoingEntries),
  }
}
