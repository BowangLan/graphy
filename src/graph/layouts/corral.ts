import { findAttribute, formatChoices, valueError } from '../attributes'
import type { Point, Rect, Size } from '../../geometry'
import { boundsOf } from '../geometry'
import {
  isEntityNode,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapNode,
} from '../model'
import { computeHygieneReport, type HygieneReport } from '../queries/hygiene'
import { getEntityProperty, getTypePropertyStats } from '../queries/properties'
import { predictNextPatterns } from '../queries/topology'

const ZONE_GAP = 48
const ZONE_PAD_X = 20
const ZONE_HEADER_H = 48
const ZONE_PAD_BOTTOM = 20
const NODE_GAP = 16
const PAIR_GAP_X = 140
const PAIR_GAP_Y = 36

export type CorralTab = 'missing' | 'broken' | 'single-threaded'

export type CorralZone = {
  id: string
  label: string
  /** The type whose nodes can be dropped here to set the property. */
  entityType?: EntityNodeType
  propertyKey?: string
  propertyValue?: string
  rect: Rect
  isCorral?: boolean
}

export type CorralGeometry = {
  tab: CorralTab
  zones: CorralZone[]
  suggestedWires: { fromId: string; toId: string; verb: string }[]
  activeIds: Set<string>
  badges: Map<string, string>
  missingNotchIds: Set<string>
}

function placeZoneColumn(
  id: string,
  label: string,
  nodes: readonly MindMapNode[],
  x: number,
  topY: number,
  sizeOf: (node: MindMapNode) => Size,
  positions: Map<string, Point>,
  extra: Partial<CorralZone> = {},
): CorralZone {
  const maxW = Math.max(...nodes.map((n) => sizeOf(n).width), 232)
  const width = maxW + ZONE_PAD_X * 2
  let y = topY + ZONE_HEADER_H
  for (const node of nodes) {
    const size = sizeOf(node)
    positions.set(node.id, { x: x + (width - size.width) / 2, y })
    y += size.height + NODE_GAP
  }
  const height = Math.max(
    ZONE_HEADER_H + 64,
    y - topY - (nodes.length > 0 ? NODE_GAP : 0) + ZONE_PAD_BOTTOM,
  )
  return {
    id,
    label,
    rect: { x, y: topY, width, height },
    ...extra,
  }
}

/**
 * Spatial Repair Corral layout for the 3 Graph Hygiene tabs:
 * - `'missing'`: missing-property corral on the left + drop-target value buckets on the right.
 * - `'broken'`: broken-link corral on the left + likely target peers on the right.
 * - `'single-threaded'`: sole-neighbor -> at-risk node pairs + 2-hop manager rescue candidates with suggested wires.
 *
 * Leaves out nodes with nothing to repair. When `doc` is filtered, pass the
 * `report` of the whole document, as links to hidden nodes aren't broken.
 */
export function computeCorralLayout(
  doc: MindMapDocument,
  tab: CorralTab,
  sizeOf: (node: MindMapNode) => Size,
  report: HygieneReport = computeHygieneReport(doc),
): { positions: Map<string, Point>; geometry: CorralGeometry } {
  const positions = new Map<string, Point>()
  const nodeById = new Map(doc.nodes.map((n) => [n.id, n]))

  const zones: CorralZone[] = []
  const suggestedWires: { fromId: string; toId: string; verb: string }[] = []
  const activeIds = new Set<string>()
  const badges = new Map<string, string>()
  const missingNotchIds = new Set<string>()

  if (tab === 'missing') {
    const missingNodes: MindMapNode[] = []
    const keyFreq = new Map<
      string,
      { entityType: EntityNodeType; key: string; count: number }
    >()

    for (const issue of report.missingProperties) {
      const node = nodeById.get(issue.nodeId)
      if (!node) continue
      missingNodes.push(node)
      activeIds.add(node.id)
      missingNotchIds.add(node.id)
      badges.set(node.id, `Missing: ${issue.missingKeys.join(', ')}`)
      for (const key of issue.missingKeys) {
        if (findAttribute(doc, issue.entityType, key)?.kind === 'relationship') continue
        const k = `${issue.entityType}::${key}`
        const entry = keyFreq.get(k)
        if (entry) entry.count += 1
        else keyFreq.set(k, { entityType: issue.entityType, key, count: 1 })
      }
    }

    for (const issue of report.invalidProperties) {
      const node = nodeById.get(issue.nodeId)
      if (!node) continue
      if (!activeIds.has(node.id)) missingNodes.push(node)
      activeIds.add(node.id)
      missingNotchIds.add(node.id)
      const previous = badges.get(node.id)
      badges.set(node.id, [previous, `Invalid: ${issue.invalidKeys.join(', ')}`].filter(Boolean).join(' · '))
    }
    let cursorX = -320
    const topY = -220

    const corralZone = placeZoneColumn(
      'corral-missing',
      `Attribute Issues (${missingNodes.length})`,
      missingNodes,
      cursorX,
      topY,
      sizeOf,
      positions,
      { isCorral: true },
    )
    zones.push(corralZone)
    cursorX += corralZone.rect.width + ZONE_GAP

    // Pick the primary missing (entityType, key) pair to build value drop-zones.
    const primary = [...keyFreq.values()].sort((a, b) => b.count - a.count)[0]
    if (primary) {
      const stats = getTypePropertyStats(doc, primary.entityType).find(
        (s) => s.key === primary.key,
      )
      const field = findAttribute(doc, primary.entityType, primary.key)
      const options = field?.kind === 'multipleChoice' ? field.options.map(option => formatChoices([option]))
        : field?.kind === 'singleChoice' ? field.options
        : field?.kind === 'boolean' ? ['true', 'false'] : stats?.distinctValues ?? []
      const values = options.filter(value => !valueError(field, value)).slice(0, 6)
      for (const value of values) {
        const peers = doc.nodes.filter(
          (n) =>
            isEntityNode(n) &&
            n.type === primary.entityType &&
            !activeIds.has(n.id) &&
            getEntityProperty(n, primary.key) === value,
        )
        for (const p of peers) activeIds.add(p.id)
        const zone = placeZoneColumn(
          `bucket-${primary.key}-${value}`,
          `${primary.key}: ${value}`,
          peers,
          cursorX,
          topY,
          sizeOf,
          positions,
          {
            entityType: primary.entityType,
            propertyKey: primary.key,
            propertyValue: value,
          },
        )
        zones.push(zone)
        cursorX += zone.rect.width + ZONE_GAP
      }
    }
  } else if (tab === 'broken') {
    const brokenNodes: MindMapNode[] = []
    for (const issue of report.brokenLinks) {
      const node = nodeById.get(issue.nodeId)
      if (!node) continue
      brokenNodes.push(node)
      activeIds.add(node.id)
      badges.set(node.id, issue.badge)
    }

    let cursorX = -300
    const topY = -220

    const corralZone = placeZoneColumn(
      'corral-broken',
      `Broken Links (${brokenNodes.length})`,
      brokenNodes,
      cursorX,
      topY,
      sizeOf,
      positions,
      { isCorral: true },
    )
    zones.push(corralZone)
    cursorX += corralZone.rect.width + ZONE_GAP

    // Surface likely peer targets based on schema patterns so users can wire them.
    const candidateTypes = new Set<string>()
    for (const issue of report.brokenLinks) {
      const node = nodeById.get(issue.nodeId)
      if (!node) continue
      const dir = issue.kind === 'no-outgoing' ? 'out' : 'in'
      const patterns = predictNextPatterns(doc, node.type, dir)
      if (patterns[0]) candidateTypes.add(patterns[0].targetType)
    }

    const targets = doc.nodes
      .filter((n) => !activeIds.has(n.id) && candidateTypes.has(n.type))
      .slice(0, 8)
    if (targets.length > 0) {
      for (const t of targets) activeIds.add(t.id)
      const targetZone = placeZoneColumn(
        'corral-broken-targets',
        'Connect Candidates',
        targets,
        cursorX,
        topY,
        sizeOf,
        positions,
      )
      zones.push(targetZone)
    }
  } else {
    // 'single-threaded'
    const topY = -220
    const leftX = -320
    let y = topY + ZONE_HEADER_H

    const leftRects: Rect[] = []
    const rightRects: Rect[] = []
    const rescueRects: Rect[] = []
    const placedIds = new Set<string>()

    for (const issue of report.singleThreaded) {
      const riskNode = nodeById.get(issue.nodeId)
      const soleNode = nodeById.get(issue.soleNeighborId)
      if (!riskNode) continue

      const riskSize = sizeOf(riskNode)
      const soleSize = soleNode ? sizeOf(soleNode) : { width: 232, height: 36 }
      const rescueNode = issue.rescueCandidateId
        ? nodeById.get(issue.rescueCandidateId)
        : undefined
      const rescueSize = rescueNode
        ? sizeOf(rescueNode)
        : { width: 232, height: 36 }

      const rowHeight = Math.max(riskSize.height, soleSize.height)

      if (soleNode && !placedIds.has(soleNode.id)) {
        positions.set(soleNode.id, { x: leftX, y })
        placedIds.add(soleNode.id)
        activeIds.add(soleNode.id)
        leftRects.push({ x: leftX, y, ...soleSize })
      }

      const riskX = leftX + Math.max(soleSize.width, 232) + PAIR_GAP_X
      if (!placedIds.has(riskNode.id)) {
        positions.set(riskNode.id, { x: riskX, y })
        placedIds.add(riskNode.id)
        activeIds.add(riskNode.id)
        badges.set(riskNode.id, '1 IN')
        rightRects.push({ x: riskX, y, ...riskSize })
      }

      if (rescueNode) {
        const rescueX = riskX + Math.max(riskSize.width, 232) + PAIR_GAP_X
        if (!placedIds.has(rescueNode.id)) {
          positions.set(rescueNode.id, { x: rescueX, y })
          placedIds.add(rescueNode.id)
          activeIds.add(rescueNode.id)
          badges.set(rescueNode.id, 'RESCUE')
          rescueRects.push({ x: rescueX, y, ...rescueSize })
        }
        suggestedWires.push({
          fromId: rescueNode.id,
          toId: riskNode.id,
          verb: issue.rescueVerb ?? 'SPONSORS',
        })
      }

      y += rowHeight + PAIR_GAP_Y
    }

    if (leftRects.length > 0) {
      const b = boundsOf(leftRects)
      zones.push({
        id: 'corral-sole-contacts',
        label: 'Sole Contact',
        rect: {
          x: b.x - ZONE_PAD_X,
          y: b.y - ZONE_HEADER_H,
          width: b.width + ZONE_PAD_X * 2,
          height: b.height + ZONE_HEADER_H + ZONE_PAD_BOTTOM,
        },
      })
    }

    if (rightRects.length > 0) {
      const b = boundsOf(rightRects)
      zones.push({
        id: 'corral-single-threaded',
        label: `Single-Threaded (${rightRects.length})`,
        isCorral: true,
        rect: {
          x: b.x - ZONE_PAD_X,
          y: b.y - ZONE_HEADER_H,
          width: b.width + ZONE_PAD_X * 2,
          height: b.height + ZONE_HEADER_H + ZONE_PAD_BOTTOM,
        },
      })
    }

    if (rescueRects.length > 0) {
      const b = boundsOf(rescueRects)
      zones.push({
        id: 'corral-rescue',
        label: '2-Hop Rescue Candidates',
        rect: {
          x: b.x - ZONE_PAD_X,
          y: b.y - ZONE_HEADER_H,
          width: b.width + ZONE_PAD_X * 2,
          height: b.height + ZONE_HEADER_H + ZONE_PAD_BOTTOM,
        },
      })
    }
  }

  return {
    positions,
    geometry: {
      tab,
      zones,
      suggestedWires,
      activeIds,
      badges,
      missingNotchIds,
    },
  }
}
