import type { Point, Rect, Size } from '../../geometry'
import { boundsOf } from '../geometry'
import {
  isEntityNode,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapNode,
} from '../model'
import { sortAxisLabels } from '../queries/matrix'
import {
  formatAggValue,
  getEntityProperty,
  getTypePropertyStats,
  parsePropertyNumber,
} from '../queries/properties'

const LANE_GAP = 32
/** Inset of a lane's header text and of its nodes, on every side. */
export const LANE_PAD = 12
export const LANE_HEADER_H = 40
const NODE_GAP = 16

export type AxisLane = {
  key: string
  label: string
  value: string | null
  rect: Rect
  nodeIds: string[]
  count: number
  rollupText?: string
}

export type AxisGeometry = {
  entityType: EntityNodeType
  propertyKey: string
  isTimeline: boolean
  lanes: AxisLane[]
  stageBounds: Rect
}

function summarizeLane(
  nodes: readonly MindMapNode[],
  aggKey?: string,
): string | undefined {
  if (!aggKey) return undefined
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
 * Arranges entities of `config.entityType` into ordered property/timeline lanes.
 * Unshown 1-hop neighbors float dynamically on selection instead of occupying
 * permanent rails.
 */
export function computeAxisLayout(
  doc: MindMapDocument,
  config: {
    entityType: EntityNodeType
    propertyKey: string
    isTimeline?: boolean
  },
  sizeOf: (node: MindMapNode) => Size,
): { positions: Map<string, Point>; geometry: AxisGeometry } {
  const positions = new Map<string, Point>()
  const primaryNodes = doc.nodes.filter(
    (node) => isEntityNode(node) && node.type === config.entityType,
  )

  const buckets = new Map<string, MindMapNode[]>()
  for (const node of primaryNodes) {
    const raw = getEntityProperty(node, config.propertyKey)?.trim()
    const key = raw && raw.length > 0 ? raw : 'Unset'
    let list = buckets.get(key)
    if (!list) {
      list = []
      buckets.set(key, list)
    }
    list.push(node)
  }

  const rawKeys = [...buckets.keys()]
  const nonUnset = rawKeys.filter((k) => k !== 'Unset')
  const looksLikeYears =
    nonUnset.length > 0 && nonUnset.every((v) => /^\d{4}$/.test(v))
  const isTimeline =
    config.isTimeline ??
    (config.propertyKey.toLowerCase() === 'year' || looksLikeYears)

  const orderedKeys = sortAxisLabels(rawKeys, config.propertyKey)

  const stats = getTypePropertyStats(doc, config.entityType)
  const aggStat =
    stats.find((s) => s.isCurrency && s.key !== config.propertyKey) ??
    stats.find(
      (s) =>
        s.isNumeric &&
        s.coverage >= 0.5 &&
        s.key !== config.propertyKey &&
        s.key.toLowerCase() !== 'year',
    )
  const aggKey = aggStat?.key

  // Measure lanes so we can center them horizontally around x = 0.
  const laneSpecs = orderedKeys.map((key) => {
    const list = buckets.get(key) ?? []
    const maxW = Math.max(...list.map((n) => sizeOf(n).width), 232)
    const contentH =
      list.reduce((sum, n) => sum + sizeOf(n).height, 0) +
      Math.max(0, list.length - 1) * NODE_GAP
    return {
      key,
      list,
      width: maxW + LANE_PAD * 2,
      height: LANE_HEADER_H + contentH + LANE_PAD * 2,
    }
  })

  const maxLaneHeight = Math.max(...laneSpecs.map((s) => s.height), 0)
  const totalLanesWidth =
    laneSpecs.reduce((sum, s) => sum + s.width, 0) +
    Math.max(0, laneSpecs.length - 1) * LANE_GAP

  let cursorX = -totalLanesWidth / 2
  const laneTop = -maxLaneHeight / 2
  const lanes: AxisLane[] = []
  const stageRects: Rect[] = []

  for (const spec of laneSpecs) {
    const rect: Rect = {
      x: cursorX,
      y: laneTop,
      width: spec.width,
      height: maxLaneHeight,
    }
    stageRects.push(rect)

    let cursorY = laneTop + LANE_HEADER_H + LANE_PAD
    for (const node of spec.list) {
      const size = sizeOf(node)
      positions.set(node.id, { x: cursorX + LANE_PAD, y: cursorY })
      cursorY += size.height + NODE_GAP
    }

    const rollupText = summarizeLane(spec.list, aggKey)
    lanes.push({
      key: spec.key,
      label: spec.key,
      value: spec.key === 'Unset' ? null : spec.key,
      rect,
      nodeIds: spec.list.map((n) => n.id),
      count: spec.list.length,
      ...(rollupText ? { rollupText } : {}),
    })

    cursorX += spec.width + LANE_GAP
  }

  const stageBounds = stageRects.length
    ? boundsOf(stageRects)
    : { x: -160, y: -120, width: 320, height: 240 }

  return {
    positions,
    geometry: {
      entityType: config.entityType,
      propertyKey: config.propertyKey,
      isTimeline,
      lanes,
      stageBounds,
    },
  }
}
