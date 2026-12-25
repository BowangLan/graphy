import { worldToScreen, type Camera } from '../../canvas/camera'
import type { GetPosition } from '../../canvas/motion'
import type { Point, Rect, Size } from '../../geometry'
import { contains, intersects } from '../../graph/geometry'
import type { HeightOf, WidthOf } from '../../graph/layout'
import type {
  MindMapDocument,
  MindMapNode,
  NodeColor,
} from '../../graph/model'
import { getNodeSpec } from '../../graph/node-types'
import { getNodeDisplayLabel } from '../../graph/queries/properties'
import type { HitRegistry } from './hit-registry'
import {
  drawCrispRect,
  readChromeTokens,
  truncateText,
  type ChromeTokens,
} from './tokens'

export type ScreenEdge = 'left' | 'right' | 'top' | 'bottom'

export type BearingCategory = 'match' | 'pinned' | 'hygiene'

export type BearingTarget = {
  nodeId: string
  label: string
  category: BearingCategory
  color?: NodeColor
}

export type ScreenChromeScene = {
  document: MindMapDocument
  heightOf: HeightOf
  widthOf?: WidthOf
  /** Single focal node (selected or unfolded) for Viewport-Edge Portal Chips. */
  focalNodeId?: string | null
  /** Hidden edge labels excluded from Portal Chips. */
  hiddenEdgeLabels?: ReadonlySet<string>
  /** Active query matches for Peripheral Bearing Ticks. */
  matchIds?: ReadonlySet<string> | null
  /** Pinned Working Set node IDs for Peripheral Bearing Ticks. */
  workingSetIds?: ReadonlySet<string> | null
  /** Hygiene alert node IDs for Peripheral Bearing Ticks. */
  hygieneIds?: ReadonlySet<string> | null
  /** Optional explicit bearing targets supplementing the sets above. */
  bearingTargets?: readonly BearingTarget[]
  /** Current pointer in CSS pixels for hover highlights & tick labels. */
  hoveredScreenPoint?: Point | null
  /** Pulled proxy IDs (excluded from portal chips while summoned nearby). */
  pulledProxyIds?: readonly string[]
}

const PORTAL_INSET = { top: 68, bottom: 64, left: 16, right: 16 } as const
const PORTAL_CHIP_H = 24
const PORTAL_CHIP_GAP = 6
const PORTAL_CHIP_MAX_W = 220
const MAX_CHIPS_PER_EDGE = 6
const TICK_CLUSTER_PX = 10

const EDGE_ARROWS: Record<ScreenEdge, string> = {
  left: '←',
  right: '→',
  top: '↑',
  bottom: '↓',
}

const CATEGORY_PRIORITY: Record<BearingCategory, number> = {
  hygiene: 3,
  pinned: 2,
  match: 1,
}

export type EdgeIntersection = {
  point: Point
  edge: ScreenEdge
}

/**
 * Liang–Barsky intersection of the ray from `origin` (inside or clamped into
 * `bounds`) to an external `target` point against `bounds`.
 */
export function intersectRayWithRect(
  origin: Point,
  target: Point,
  bounds: Rect,
): EdgeIntersection | null {
  const minX = bounds.x
  const maxX = bounds.x + bounds.width
  const minY = bounds.y
  const maxY = bounds.y + bounds.height

  // Clamp origin strictly inside bounds so a ray to any exterior target exits cleanly.
  const ox = Math.min(maxX - 0.5, Math.max(minX + 0.5, origin.x))
  const oy = Math.min(maxY - 0.5, Math.max(minY + 0.5, origin.y))

  const dx = target.x - ox
  const dy = target.y - oy
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return null

  const p = [-dx, dx, -dy, dy]
  const q = [ox - minX, maxX - ox, oy - minY, maxY - oy]
  const edges: ScreenEdge[] = ['left', 'right', 'top', 'bottom']

  let tExit = 1
  let exitEdge: ScreenEdge | null = null

  for (let i = 0; i < 4; i += 1) {
    if (Math.abs(p[i]) < 1e-9) {
      if (q[i] < 0) return null
      continue
    }
    const t = q[i] / p[i]
    if (p[i] > 0 && t < tExit) {
      tExit = t
      exitEdge = edges[i]
    }
  }

  if (!exitEdge || tExit < 0) return null

  return {
    point: {
      x: ox + tExit * dx,
      y: oy + tExit * dy,
    },
    edge: exitEdge,
  }
}

/**
 * Packs 1D intervals (`idealStart`, `length`) inside `[min, max]` with at least
 * `gap` spacing and zero overlap.
 */
export function packIntervals1D(
  items: readonly { idealCenter: number; length: number }[],
  min: number,
  max: number,
  gap: number,
): number[] {
  if (items.length === 0) return []
  const starts = items.map((item) => item.idealCenter - item.length / 2)

  // Forward pass: push items down/right to remove overlaps and clamp to `min`.
  starts[0] = Math.max(min, starts[0])
  for (let i = 1; i < starts.length; i += 1) {
    const prevEnd = starts[i - 1] + items[i - 1].length + gap
    if (starts[i] < prevEnd) starts[i] = prevEnd
  }

  // Backward pass: clamp last item inside `max` and pull earlier items back if needed.
  const lastIdx = starts.length - 1
  const lastOverflow = starts[lastIdx] + items[lastIdx].length - max
  if (lastOverflow > 0) {
    starts[lastIdx] = Math.max(min, starts[lastIdx] - lastOverflow)
    for (let i = lastIdx - 1; i >= 0; i -= 1) {
      const maxStart = starts[i + 1] - gap - items[i].length
      if (starts[i] > maxStart) starts[i] = Math.max(min, maxStart)
    }
  }

  return starts
}

function getScreenNodeRect(
  node: MindMapNode,
  camera: Camera,
  getPosition: GetPosition,
  heightOf: HeightOf,
  widthOf?: WidthOf,
): Rect {
  const pos = getPosition(node)
  const { size } = getNodeSpec(node.type)
  const w = widthOf?.(node.id) ?? size.width
  const h = heightOf(node.id) ?? size.height
  const topLeft = worldToScreen(camera, pos)
  return {
    x: topLeft.x,
    y: topLeft.y,
    width: w * camera.zoom,
    height: h * camera.zoom,
  }
}

/**
 * Draws screen-space canvas chrome (Viewport-Edge Portal Chips and Peripheral
 * Bearing Ticks) in CSS pixel coordinates and populates `hits` screen targets.
 */
export function drawScreenChrome(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  viewport: Size,
  scene: ScreenChromeScene,
  getPosition: GetPosition,
  hits?: HitRegistry,
) {
  hits?.clearScreen()

  if (viewport.width < 120 || viewport.height < 160) return

  const hasPortal = Boolean(scene.focalNodeId)
  const hasBearings =
    Boolean(scene.matchIds?.size) ||
    Boolean(scene.workingSetIds?.size) ||
    Boolean(scene.hygieneIds?.size) ||
    Boolean(scene.bearingTargets?.length)

  if (!hasPortal && !hasBearings) return

  const tokens = readChromeTokens(ctx.canvas)
  const viewportRect: Rect = {
    x: 0,
    y: 0,
    width: viewport.width,
    height: viewport.height,
  }
  const nodeById = new Map(scene.document.nodes.map((node) => [node.id, node]))

  if (hasPortal && scene.focalNodeId) {
    drawPortalChips(
      ctx,
      camera,
      viewport,
      viewportRect,
      scene,
      nodeById,
      getPosition,
      tokens,
      hits,
    )
  }

  if (hasBearings) {
    drawBearingTicks(
      ctx,
      camera,
      viewport,
      viewportRect,
      scene,
      nodeById,
      getPosition,
      tokens,
      hits,
    )
  }
}

// ---------------------------------------------------------------------------
// Viewport-Edge Portal Chips
// ---------------------------------------------------------------------------

type PortalCandidate = {
  nodeId: string
  anchorId: string
  verb: string
  label: string
  color?: NodeColor
  edge: ScreenEdge
  idealPos: number
  width: number
}

function drawPortalChips(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  viewport: Size,
  viewportRect: Rect,
  scene: ScreenChromeScene,
  nodeById: ReadonlyMap<string, MindMapNode>,
  getPosition: GetPosition,
  tokens: ChromeTokens,
  hits?: HitRegistry,
) {
  const focalNode = scene.focalNodeId
    ? nodeById.get(scene.focalNodeId)
    : undefined
  if (!focalNode) return

  const safeRect: Rect = {
    x: PORTAL_INSET.left,
    y: PORTAL_INSET.top,
    width: Math.max(80, viewport.width - PORTAL_INSET.left - PORTAL_INSET.right),
    height: Math.max(
      80,
      viewport.height - PORTAL_INSET.top - PORTAL_INSET.bottom,
    ),
  }

  const focalScreen = getScreenNodeRect(
    focalNode,
    camera,
    getPosition,
    scene.heightOf,
    scene.widthOf,
  )
  const anchorCenter: Point = {
    x: focalScreen.x + focalScreen.width / 2,
    y: focalScreen.y + focalScreen.height / 2,
  }

  const pulledSet = new Set(scene.pulledProxyIds ?? [])
  const neighborVerb = new Map<string, string>()

  for (const edge of scene.document.edges) {
    if (
      scene.hiddenEdgeLabels?.size &&
      scene.hiddenEdgeLabels.has(edge.label ?? '')
    ) {
      continue
    }
    let neighborId: string | null = null
    if (edge.from.nodeId === focalNode.id) neighborId = edge.to.nodeId
    else if (edge.to.nodeId === focalNode.id) neighborId = edge.from.nodeId
    if (!neighborId || neighborId === focalNode.id || pulledSet.has(neighborId)) {
      continue
    }
    const existing = neighborVerb.get(neighborId)
    if (existing === undefined || (!existing && edge.label)) {
      neighborVerb.set(neighborId, edge.label?.trim() ?? '')
    }
  }

  if (neighborVerb.size === 0) return

  const byEdge: Record<ScreenEdge, PortalCandidate[]> = {
    left: [],
    right: [],
    top: [],
    bottom: [],
  }

  ctx.save()
  ctx.font = `500 11px ${tokens.fontFamily}`

  for (const [neighborId, verb] of neighborVerb) {
    const neighbor = nodeById.get(neighborId)
    if (!neighbor) continue

    const screenRect = getScreenNodeRect(
      neighbor,
      camera,
      getPosition,
      scene.heightOf,
      scene.widthOf,
    )
    // Skip neighbors that are already visible inside the viewport.
    if (intersects(screenRect, viewportRect)) continue

    const neighborCenter: Point = {
      x: screenRect.x + screenRect.width / 2,
      y: screenRect.y + screenRect.height / 2,
    }

    const hit = intersectRayWithRect(anchorCenter, neighborCenter, safeRect)
    if (!hit) continue

    const label = getNodeDisplayLabel(neighbor).trim() || 'Untitled'
    const arrow = EDGE_ARROWS[hit.edge]
    const fullText = `${arrow} ${verb ? `${verb} · ` : ''}${label}`
    const measuredW = Math.ceil(ctx.measureText(fullText).width) + 20
    const width = Math.min(PORTAL_CHIP_MAX_W, Math.max(76, measuredW))

    byEdge[hit.edge].push({
      nodeId: neighbor.id,
      anchorId: focalNode.id,
      verb,
      label,
      color:
        neighbor.appearance.colorMode !== 'none'
          ? neighbor.appearance.color
          : undefined,
      edge: hit.edge,
      idealPos:
        hit.edge === 'left' || hit.edge === 'right'
          ? hit.point.y
          : hit.point.x,
      width,
    })
  }

  const edges: ScreenEdge[] = ['left', 'right', 'top', 'bottom']
  for (const edge of edges) {
    const list = byEdge[edge]
    if (list.length === 0) continue

    list.sort((a, b) => a.idealPos - b.idealPos)
    const overflow = Math.max(0, list.length - MAX_CHIPS_PER_EDGE)
    const visible = list.slice(0, MAX_CHIPS_PER_EDGE)
    const overflowText = overflow > 0 ? `+${overflow} More` : null
    const overflowW = overflowText
      ? Math.ceil(ctx.measureText(overflowText).width) + 16
      : 0

    const isVertical = edge === 'left' || edge === 'right'
    const packSpecs = visible.map((item) => ({
      idealCenter: item.idealPos,
      length: isVertical ? PORTAL_CHIP_H : item.width,
    }))
    if (overflowText) {
      const last = visible[visible.length - 1]
      packSpecs.push({
        idealCenter:
          last.idealPos + (isVertical ? PORTAL_CHIP_H : overflowW / 2 + 24),
        length: isVertical ? PORTAL_CHIP_H : overflowW,
      })
    }

    const minBound = isVertical ? safeRect.y : safeRect.x
    const maxBound = isVertical
      ? safeRect.y + safeRect.height
      : safeRect.x + safeRect.width
    const starts = packIntervals1D(packSpecs, minBound, maxBound, PORTAL_CHIP_GAP)

    for (let i = 0; i < visible.length; i += 1) {
      const item = visible[i]
      const start = starts[i]
      const rect: Rect =
        edge === 'left'
          ? { x: safeRect.x, y: start, width: item.width, height: PORTAL_CHIP_H }
          : edge === 'right'
            ? {
                x: safeRect.x + safeRect.width - item.width,
                y: start,
                width: item.width,
                height: PORTAL_CHIP_H,
              }
            : edge === 'top'
              ? {
                  x: start,
                  y: safeRect.y,
                  width: item.width,
                  height: PORTAL_CHIP_H,
                }
              : {
                  x: start,
                  y: safeRect.y + safeRect.height - PORTAL_CHIP_H,
                  width: item.width,
                  height: PORTAL_CHIP_H,
                }

      const hovered = scene.hoveredScreenPoint
        ? contains(rect, scene.hoveredScreenPoint)
        : false

      drawCrispRect(ctx, rect, {
        fill: hovered ? tokens.hover : tokens.surface,
        stroke: hovered ? tokens.foreground : tokens.borderStrong,
        lineWidth: 1,
      })

      // 3px left node-* accent bar
      const barColor = tokens.nodeColor(item.color) ?? tokens.borderStrong
      ctx.fillStyle = barColor
      ctx.fillRect(rect.x, rect.y, 3, rect.height)

      // Text: `← VERB · Name`
      const textX = rect.x + 9
      const centerY = rect.y + rect.height / 2 + 0.5
      const maxTextW = rect.width - 15
      const prefix = `${EDGE_ARROWS[edge]} ${item.verb ? `${item.verb} · ` : ''}`
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'

      const prefixW = ctx.measureText(prefix).width
      if (prefixW < maxTextW - 20) {
        ctx.fillStyle = tokens.muted
        ctx.fillText(prefix, textX, centerY)
        ctx.fillStyle = tokens.foreground
        ctx.fillText(
          truncateText(ctx, item.label, maxTextW - prefixW),
          textX + prefixW,
          centerY,
        )
      } else {
        ctx.fillStyle = tokens.foreground
        ctx.fillText(
          truncateText(ctx, `${prefix}${item.label}`, maxTextW),
          textX,
          centerY,
        )
      }

      hits?.addScreen({
        kind: 'portal-chip',
        nodeId: item.nodeId,
        anchorId: item.anchorId,
        verb: item.verb,
        label: item.label,
        rect,
      })
    }

    // Overflow indicator chip (`+N More`)
    if (overflowText) {
      const start = starts[visible.length]
      const rect: Rect =
        edge === 'left'
          ? { x: safeRect.x, y: start, width: overflowW, height: PORTAL_CHIP_H }
          : edge === 'right'
            ? {
                x: safeRect.x + safeRect.width - overflowW,
                y: start,
                width: overflowW,
                height: PORTAL_CHIP_H,
              }
            : edge === 'top'
              ? {
                  x: start,
                  y: safeRect.y,
                  width: overflowW,
                  height: PORTAL_CHIP_H,
                }
              : {
                  x: start,
                  y: safeRect.y + safeRect.height - PORTAL_CHIP_H,
                  width: overflowW,
                  height: PORTAL_CHIP_H,
                }
      drawCrispRect(ctx, rect, {
        fill: tokens.surface,
        stroke: tokens.border,
        lineWidth: 1,
      })
      ctx.fillStyle = tokens.muted
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(
        overflowText,
        rect.x + rect.width / 2,
        rect.y + rect.height / 2 + 0.5,
      )
    }
  }

  ctx.restore()
}

// ---------------------------------------------------------------------------
// Peripheral Bearing Ticks
// ---------------------------------------------------------------------------

type RawTick = {
  nodeId: string
  label: string
  category: BearingCategory
  color?: NodeColor
  edge: ScreenEdge
  pos: number
}

type TickCluster = {
  nodeId: string
  label: string
  count: number
  category: BearingCategory
  color?: NodeColor
  edge: ScreenEdge
  pos: number
}

function drawBearingTicks(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  viewport: Size,
  viewportRect: Rect,
  scene: ScreenChromeScene,
  nodeById: ReadonlyMap<string, MindMapNode>,
  getPosition: GetPosition,
  tokens: ChromeTokens,
  hits?: HitRegistry,
) {
  const candidates = new Map<string, BearingTarget>()

  const upsert = (
    nodeId: string,
    category: BearingCategory,
    explicitLabel?: string,
    explicitColor?: NodeColor,
  ) => {
    const existing = candidates.get(nodeId)
    if (
      existing &&
      CATEGORY_PRIORITY[existing.category] >= CATEGORY_PRIORITY[category]
    ) {
      return
    }
    const node = nodeById.get(nodeId)
    if (!node) return
    const label =
      explicitLabel ?? (getNodeDisplayLabel(node).trim() || 'Untitled')
    const color =
      explicitColor ??
      (node.appearance.colorMode !== 'none'
        ? node.appearance.color
        : undefined)
    candidates.set(nodeId, { nodeId, label, category, color })
  }

  if (scene.hygieneIds) {
    for (const id of scene.hygieneIds) upsert(id, 'hygiene')
  }
  if (scene.workingSetIds) {
    for (const id of scene.workingSetIds) upsert(id, 'pinned')
  }
  if (scene.matchIds) {
    for (const id of scene.matchIds) upsert(id, 'match')
  }
  if (scene.bearingTargets) {
    for (const target of scene.bearingTargets) {
      upsert(target.nodeId, target.category, target.label, target.color)
    }
  }

  if (candidates.size === 0) return

  const centerPoint: Point = {
    x: viewport.width / 2,
    y: viewport.height / 2,
  }
  const edgeBounds: Rect = {
    x: 2,
    y: 2,
    width: Math.max(10, viewport.width - 4),
    height: Math.max(10, viewport.height - 4),
  }

  const ticksByEdge: Record<ScreenEdge, RawTick[]> = {
    left: [],
    right: [],
    top: [],
    bottom: [],
  }

  for (const target of candidates.values()) {
    const node = nodeById.get(target.nodeId)
    if (!node) continue
    const screenRect = getScreenNodeRect(
      node,
      camera,
      getPosition,
      scene.heightOf,
      scene.widthOf,
    )
    if (intersects(screenRect, viewportRect)) continue

    const targetCenter: Point = {
      x: screenRect.x + screenRect.width / 2,
      y: screenRect.y + screenRect.height / 2,
    }
    const hit = intersectRayWithRect(centerPoint, targetCenter, edgeBounds)
    if (!hit) continue

    ticksByEdge[hit.edge].push({
      nodeId: target.nodeId,
      label: target.label,
      category: target.category,
      color: target.color,
      edge: hit.edge,
      pos:
        hit.edge === 'left' || hit.edge === 'right'
          ? hit.point.y
          : hit.point.x,
    })
  }

  let hoveredCluster: { cluster: TickCluster; tickRect: Rect } | null = null

  const edges: ScreenEdge[] = ['left', 'right', 'top', 'bottom']
  for (const edge of edges) {
    const raw = ticksByEdge[edge]
    if (raw.length === 0) continue

    raw.sort((a, b) => a.pos - b.pos)

    // Cluster ticks within 10px along each screen edge.
    const clusters: TickCluster[] = []
    for (const tick of raw) {
      const prev = clusters[clusters.length - 1]
      if (prev && tick.pos - prev.pos <= TICK_CLUSTER_PX) {
        prev.count += 1
        if (
          CATEGORY_PRIORITY[tick.category] > CATEGORY_PRIORITY[prev.category]
        ) {
          prev.category = tick.category
          prev.nodeId = tick.nodeId
          prev.label = tick.label
          prev.color = tick.color
        }
      } else {
        clusters.push({
          nodeId: tick.nodeId,
          label: tick.label,
          count: 1,
          category: tick.category,
          color: tick.color,
          edge,
          pos: tick.pos,
        })
      }
    }

    for (const cluster of clusters) {
      const displayLabel =
        cluster.count > 1
          ? `${cluster.label} +${cluster.count - 1}`
          : cluster.label

      const tickRect: Rect =
        edge === 'left'
          ? { x: 2, y: Math.round(cluster.pos - 4), width: 2, height: 8 }
          : edge === 'right'
            ? {
                x: viewport.width - 4,
                y: Math.round(cluster.pos - 4),
                width: 2,
                height: 8,
              }
            : edge === 'top'
              ? { x: Math.round(cluster.pos - 4), y: 2, width: 8, height: 2 }
              : {
                  x: Math.round(cluster.pos - 4),
                  y: viewport.height - 4,
                  width: 8,
                  height: 2,
                }

      // Comfortable 14x14px hit rect centered over the 2x8px tick.
      const hitRect: Rect = {
        x: Math.round(tickRect.x + tickRect.width / 2 - 7),
        y: Math.round(tickRect.y + tickRect.height / 2 - 7),
        width: 14,
        height: 14,
      }

      const tickColor =
        cluster.category === 'hygiene'
          ? tokens.danger
          : cluster.category === 'pinned'
            ? (tokens.nodeColor(cluster.color) ?? tokens.foreground)
            : tokens.foreground

      ctx.save()
      ctx.fillStyle = tickColor
      ctx.fillRect(tickRect.x, tickRect.y, tickRect.width, tickRect.height)
      ctx.restore()

      hits?.addScreen({
        kind: 'bearing-tick',
        nodeId: cluster.nodeId,
        label: displayLabel,
        category: cluster.category,
        rect: hitRect,
      })

      if (
        scene.hoveredScreenPoint &&
        contains(hitRect, scene.hoveredScreenPoint)
      ) {
        hoveredCluster = {
          cluster: { ...cluster, label: displayLabel },
          tickRect,
        }
      }
    }
  }

  // Paint crisp 0px hover label when pointer hits a bearing tick.
  if (hoveredCluster) {
    const { cluster, tickRect } = hoveredCluster
    ctx.save()
    ctx.font = `500 11px ${tokens.fontFamily}`
    const text = truncateText(ctx, cluster.label, 180)
    const padX = 6
    const labelH = 20
    const labelW = Math.ceil(ctx.measureText(text).width) + padX * 2

    let lx = tickRect.x
    let ly = tickRect.y
    if (cluster.edge === 'left') {
      lx = tickRect.x + tickRect.width + 6
      ly = Math.round(tickRect.y + tickRect.height / 2 - labelH / 2)
    } else if (cluster.edge === 'right') {
      lx = tickRect.x - labelW - 6
      ly = Math.round(tickRect.y + tickRect.height / 2 - labelH / 2)
    } else if (cluster.edge === 'top') {
      lx = Math.round(tickRect.x + tickRect.width / 2 - labelW / 2)
      ly = tickRect.y + tickRect.height + 6
    } else {
      lx = Math.round(tickRect.x + tickRect.width / 2 - labelW / 2)
      ly = tickRect.y - labelH - 6
    }

    lx = Math.max(8, Math.min(viewport.width - labelW - 8, lx))
    ly = Math.max(8, Math.min(viewport.height - labelH - 8, ly))

    const labelRect: Rect = { x: lx, y: ly, width: labelW, height: labelH }
    drawCrispRect(ctx, labelRect, {
      fill: tokens.surface,
      stroke:
        cluster.category === 'hygiene' ? tokens.danger : tokens.borderStrong,
      lineWidth: 1,
    })
    ctx.fillStyle = tokens.foreground
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      text,
      labelRect.x + labelRect.width / 2,
      labelRect.y + labelRect.height / 2 + 0.5,
    )
    ctx.restore()
  }
}
