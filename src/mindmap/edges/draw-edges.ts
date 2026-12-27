import { readChromeTokens, type ChromeTokens } from '../overlays/tokens'
import type { Point } from '../../geometry'
import type { Anchor } from '../../graph/geometry'
import type { HeightOf } from '../../graph/layout'
import type { EdgeEnd, EdgeType, MindMapDocument, MindMapEdge, MindMapNode, Selection } from '../../graph/model'
import {
  buildTimelineArc,
  resolveEdgeAnchors,
  resolveEndAnchor,
  resolveNodeRect,
  type RowAnchorY,
  type WidthOf,
} from './anchors'
import { edgeTypes } from './edge-types'
import { FLOW_DASH } from './flow'
import { createHighlightTest, type Hovered } from './highlight'
import {
  computeLaneOffsets,
  edgeIntersectsAperture,
  getApertureLabelPoint,
  rectIntersectsAperture,
  resolveLabelCollisions,
  type Aperture,
  type LabelBox,
} from './layout-helpers'
import { getSemanticEdgeStyle, type ArrowheadStyle } from './semantic'

const EDGE_WIDTH = 1.5
const HIGHLIGHT_EDGE_WIDTH = 2
const QUIET_EDGE_WIDTH = 1
const QUIET_EDGE_ALPHA = 0.45
const DIMMED_EDGE_ALPHA = 0.2
const STUB_LENGTH = 18
const ARROW_LENGTH = 5
const ARROW_HALF_WIDTH = 3
const MAX_APERTURE_LABELS = 12
const LABEL_HEIGHT = 16
const LABEL_PAD_X = 4

/** The loose end of an edge being dragged out of a port. */
export type Connection = { from: EdgeEnd; pointer: Point }

export type Scene = {
  map: MindMapDocument
  selection: Selection
  hovered: Hovered
  connection: Connection | null
  /** For the edge being dragged. */
  newEdgeType: EdgeType
  /** How far the dashes have moved. */
  flowOffset: number
  heightOf: HeightOf
  /** Edge decluttering mode. Defaults to `'all'` for backwards compatibility. */
  curtainMode?: 'quiet' | 'stubs' | 'all'
  /** Label visibility mode. Defaults to `'always'` in `'all'` curtain, `'auto'` otherwise. */
  edgeLabelMode?: 'auto' | 'always' | 'off'
  /** Monochrome stroke weight, dash pattern, and arrowhead style per relationship verb. */
  semanticEdgeStyles?: boolean
  /** Current viewport zoom, used for label LOD. */
  zoom?: number
  /** Hold-`X` X-Ray Aperture square in world coordinates. */
  aperture?: Aperture | null
  /** Relationship verbs currently hidden from canvas rendering and hit testing. */
  hiddenEdgeLabels?: ReadonlySet<string>
  /** Extra edges forced into highlight (e.g. Provenance Beams, Path Ribbons). */
  forcedHighlightedEdgeIds?: ReadonlySet<string> | null
  /** Extra nodes whose incident edges stand out (e.g. Drag-Tension). */
  activeNodeIds?: ReadonlySet<string> | null
  /** Dimmed nodes whose non-active incident edges soften further. */
  dimmedNodeIds?: ReadonlySet<string> | null
  /** Dynamic node width override for widened sheet or unfolded focus cards. */
  widthOf?: WidthOf
  /** Per-edge anchor Y override for Patchbay Backlink Anchors. */
  rowAnchorY?: RowAnchorY
  /** Compare Dock top cards that anchor from bottom center down to neighbor top center. */
  compareBottomPortNodeIds?: ReadonlySet<string> | null
  /** Timeline nodes whose internal edges render as soaring upper citation arcs. */
  timelineArcNodeIds?: ReadonlySet<string> | null
  /** Respects `prefers-reduced-motion`: renders crisp static arrowheads without dash flow. */
  reducedMotion?: boolean
}

export type EdgeScene = Scene

type PreparedEdge = {
  edge: MindMapEdge
  from: Anchor
  to: Anchor
  isTimelineArc: boolean
  isDimmed: boolean
}

type EdgeGeometry = { path: Path2D; midpoint: Point; from: Anchor; to: Anchor }

type PendingLabel = LabelBox & {
  text: string
  isHighlighted: boolean
}

type StubBucket = {
  inCount: number
  inAnchor: Anchor | null
  outCount: number
  outAnchor: Anchor | null
  isDimmed: boolean
}

export function drawEdges(ctx: CanvasRenderingContext2D, scene: Scene) {
  const {
    map,
    selection,
    hovered,
    connection,
    newEdgeType,
    flowOffset,
    heightOf,
    curtainMode = 'all',
    edgeLabelMode,
    semanticEdgeStyles = false,
    zoom = 1,
    aperture = null,
    hiddenEdgeLabels,
    forcedHighlightedEdgeIds = null,
    activeNodeIds = null,
    dimmedNodeIds = null,
    widthOf,
    rowAnchorY,
    compareBottomPortNodeIds = null,
    timelineArcNodeIds = null,
    reducedMotion = false,
  } = scene

  const resolvedLabelMode = edgeLabelMode ?? (curtainMode === 'all' ? 'always' : 'auto')

  const tokens = readChromeTokens(ctx.canvas)
  const { foreground, muted, border: borderColor, borderStrong: defaultStroke } = tokens

  // The aperture follows the pointer, so what it shows can't also depend on
  // which node the pointer happens to be over.
  const isHighlightedEdge = createHighlightTest(selection, aperture ? null : hovered, {
    forcedEdgeIds: forcedHighlightedEdgeIds,
    activeNodeIds,
  })
  const nodeById = new Map(map.nodes.map((node) => [node.id, node]))
  const apertureNodeIds = new Set<string>()
  if (aperture) {
    for (const node of map.nodes) {
      const rect = resolveNodeRect(node, heightOf, widthOf)
      if (rectIntersectsAperture(rect, aperture)) apertureNodeIds.add(node.id)
    }
  }

  const backgroundEdges: PreparedEdge[] = []
  const apertureEdges: PreparedEdge[] = []
  const selectedEdges: PreparedEdge[] = []
  const highlightedEdges: PreparedEdge[] = []
  const visibleEdges: MindMapEdge[] = []

  for (const edge of map.edges) {
    if (hiddenEdgeLabels && hiddenEdgeLabels.size > 0 && hiddenEdgeLabels.has(edge.label ?? '')) {
      continue
    }

    const anchors = resolveEdgeAnchors(nodeById, edge, {
      heightOf,
      widthOf,
      rowAnchorY,
      compareBottomPortNodeIds,
    })
    if (!anchors) continue
    visibleEdges.push(edge)

    const isTimelineArc =
      Boolean(timelineArcNodeIds?.has(edge.from.nodeId)) && Boolean(timelineArcNodeIds?.has(edge.to.nodeId))

    const isDimmed = Boolean(dimmedNodeIds?.has(edge.from.nodeId) || dimmedNodeIds?.has(edge.to.nodeId))
    const item = { edge, ...anchors, isTimelineArc, isDimmed }
    if (isHighlightedEdge(edge)) highlightedEdges.push(item)
    else if (selection?.kind === 'edge' && selection.id === edge.id) selectedEdges.push(item)
    else if (aperture && insideAperture(item, aperture)) apertureEdges.push(item)
    else backgroundEdges.push(item)
  }

  // Test the unshifted path only while the aperture is open.
  function insideAperture({ edge, from, to, isTimelineArc }: PreparedEdge, frame: Aperture) {
    if (apertureNodeIds.has(edge.from.nodeId) || apertureNodeIds.has(edge.to.nodeId)) return true
    const middle = isTimelineArc ? buildTimelineArc(from, to).midpoint : edgeTypes[edge.type].getMidpoint(from, to)
    return edgeIntersectsAperture(from.point, middle, to.point, frame)
  }

  // Every visible edge counts, not just the ones that stand out, so edges never
  // move when they're highlighted.
  const laneOffsets = computeLaneOffsets(visibleEdges, nodeById)

  const resolveGeometry = (item: PreparedEdge): EdgeGeometry => {
    const laneOffset = laneOffsets.get(item.edge.id) ?? 0
    if (item.isTimelineArc) {
      return buildTimelineArc(item.from, item.to, laneOffset)
    }
    const spec = edgeTypes[item.edge.type]
    return {
      path: spec.getPath(item.from, item.to, laneOffset),
      midpoint: spec.getMidpoint(item.from, item.to, laneOffset),
      from: item.from,
      to: item.to,
    }
  }

  const resolveColors = ({ edge }: PreparedEdge) => ({
    from: getNodeStroke(nodeById.get(edge.from.nodeId), tokens),
    to: getNodeStroke(nodeById.get(edge.to.nodeId), tokens),
  })

  /**
   * A solid edge in its nodes' colors. While the aperture is open, every edge
   * that stands out is drawn this way, whether it's lifted or selected.
   */
  const drawSolidEdge = (item: PreparedEdge, geom: EdgeGeometry) => {
    const colors = resolveColors(item)
    const sem = semanticEdgeStyles ? getSemanticEdgeStyle(item.edge.label) : null
    ctx.save()
    ctx.lineWidth = sem ? Math.max(sem.width, 1.5) : HIGHLIGHT_EDGE_WIDTH
    ctx.strokeStyle = createEdgeStroke(
      ctx,
      geom.from.point,
      geom.to.point,
      colors.from ?? foreground,
      colors.to ?? foreground,
    )
    if (sem && sem.dash.length > 0) ctx.setLineDash([...sem.dash])
    ctx.stroke(geom.path)
    drawArrowhead(ctx, geom.to, colors.to ?? foreground, sem?.arrow ?? 'filled')
    ctx.restore()
  }

  const pendingLabels: PendingLabel[] = []
  const queueLabel = (text: string, point: Point, isHighlighted: boolean, id: string) => {
    ctx.save()
    ctx.font = `500 10px ${tokens.fontFamily}`
    const width = ctx.measureText(text).width + LABEL_PAD_X * 2
    ctx.restore()
    pendingLabels.push({
      id,
      text,
      x: point.x,
      y: point.y,
      width,
      height: LABEL_HEIGHT,
      isHighlighted,
    })
  }

  // Pass 1: Background edges (quiet curtain, directional stubs, or full default).
  if (curtainMode === 'stubs') {
    const stubBuckets = new Map<string, StubBucket>()
    const ensureBucket = (nodeId: string): StubBucket => {
      let bucket = stubBuckets.get(nodeId)
      if (!bucket) {
        bucket = {
          inCount: 0,
          inAnchor: null,
          outCount: 0,
          outAnchor: null,
          isDimmed: Boolean(dimmedNodeIds?.has(nodeId)),
        }
        stubBuckets.set(nodeId, bucket)
      }
      return bucket
    }

    for (const item of backgroundEdges) {
      const fromBucket = ensureBucket(item.edge.from.nodeId)
      fromBucket.outCount += 1
      if (!fromBucket.outAnchor) fromBucket.outAnchor = item.from

      const toBucket = ensureBucket(item.edge.to.nodeId)
      toBucket.inCount += 1
      if (!toBucket.inAnchor) toBucket.inAnchor = item.to
    }

    drawStubsAndDegreeCaps(ctx, stubBuckets.values(), tokens)
  } else {
    const quiet = curtainMode === 'quiet'
    const labelZoom = quiet ? 0.5 : 0.45
    for (const item of backgroundEdges) {
      const geom = resolveGeometry(item)
      const sem = !quiet && semanticEdgeStyles ? getSemanticEdgeStyle(item.edge.label) : null
      ctx.save()
      ctx.lineWidth = quiet ? QUIET_EDGE_WIDTH : (sem?.width ?? EDGE_WIDTH)
      ctx.strokeStyle = quiet ? borderColor : defaultStroke
      if (sem?.dash.length) ctx.setLineDash([...sem.dash])
      if (item.isDimmed) ctx.globalAlpha = DIMMED_EDGE_ALPHA
      else if (quiet) ctx.globalAlpha = QUIET_EDGE_ALPHA
      ctx.stroke(geom.path)
      if (sem && !item.isDimmed) drawArrowhead(ctx, geom.to, defaultStroke, sem.arrow)
      ctx.restore()

      if (item.edge.label && resolvedLabelMode === 'always' && !item.isDimmed && zoom >= labelZoom) {
        queueLabel(item.edge.label, geom.midpoint, false, item.edge.id)
      }
    }
  }

  // Pass 2A: Aperture-lifted edges (node colors + arrowheads + up to 12 nearest labels).
  const apertureLabelCandidates: {
    id: string
    text: string
    point: Point
    distSq: number
  }[] = []

  for (const item of apertureEdges) {
    const geom = resolveGeometry(item)
    drawSolidEdge(item, geom)

    if (item.edge.label && resolvedLabelMode !== 'off' && aperture) {
      const ends = [geom.from.point, geom.midpoint, geom.to.point] as const
      // An edge that only touches a node in the aperture may run outside it.
      const labelPoint = edgeIntersectsAperture(...ends, aperture)
        ? getApertureLabelPoint(...ends, aperture)
        : geom.midpoint
      const dx = labelPoint.x - aperture.center.x
      const dy = labelPoint.y - aperture.center.y
      apertureLabelCandidates.push({
        id: item.edge.id,
        text: item.edge.label,
        point: labelPoint,
        distSq: dx * dx + dy * dy,
      })
    }
  }

  if (apertureLabelCandidates.length > 0) {
    apertureLabelCandidates.sort((a, b) => a.distSq - b.distSq)
    for (const candidate of apertureLabelCandidates.slice(0, MAX_APERTURE_LABELS)) {
      queueLabel(candidate.text, candidate.point, true, candidate.id)
    }
  }

  // Pass 2B: Selected edges (not otherwise highlighted).
  for (const item of selectedEdges) {
    const geom = resolveGeometry(item)
    if (aperture) {
      drawSolidEdge(item, geom)
    } else {
      const sem = semanticEdgeStyles ? getSemanticEdgeStyle(item.edge.label) : null
      ctx.save()
      ctx.lineWidth = sem ? sem.width : EDGE_WIDTH
      ctx.strokeStyle = foreground
      if (sem && sem.dash.length > 0) ctx.setLineDash([...sem.dash])
      ctx.stroke(geom.path)
      drawArrowhead(ctx, geom.to, foreground, sem?.arrow ?? 'filled')
      ctx.restore()
    }

    if (item.edge.label && resolvedLabelMode !== 'off') {
      queueLabel(item.edge.label, geom.midpoint, true, item.edge.id)
    }
  }

  // Pass 2C: Highlighted edges (hovered, selected nodes, Provenance Beams, Path Ribbons).
  for (const item of highlightedEdges) {
    const geom = resolveGeometry(item)
    if (reducedMotion || aperture) {
      drawSolidEdge(item, geom)
    } else {
      const colors = resolveColors(item)
      const strokeWith = (fallback: string) =>
        createEdgeStroke(ctx, geom.from.point, geom.to.point, colors.from ?? fallback, colors.to ?? fallback)
      const isColored = Boolean(colors.from ?? colors.to)
      const sem = semanticEdgeStyles ? getSemanticEdgeStyle(item.edge.label) : null
      drawFlowingEdge(ctx, geom.path, {
        base: strokeWith(defaultStroke),
        baseAlpha: isColored ? 0.35 : 1,
        baseWidth: sem ? sem.width : EDGE_WIDTH,
        baseDash: sem ? sem.dash : [],
        dashes: strokeWith(foreground),
        dashWidth: sem ? Math.max(sem.width + 0.35, 1.6) : HIGHLIGHT_EDGE_WIDTH,
        offset: flowOffset,
      })
      ctx.save()
      drawArrowhead(ctx, geom.to, colors.to ?? foreground, sem?.arrow ?? 'filled')
      ctx.restore()
    }

    if (item.edge.label && resolvedLabelMode !== 'off') {
      queueLabel(item.edge.label, geom.midpoint, true, item.edge.id)
    }
  }

  // Pass 3: 1D vertical label repulsion & drawing.
  for (const label of resolveLabelCollisions(pendingLabels)) drawLabel(ctx, label, tokens)

  // Pass 4: Loose edge currently being dragged out of a port.
  const from = connection && resolveEndAnchor(nodeById, connection.from, heightOf, widthOf)
  if (from && connection) {
    const to: Anchor = {
      point: connection.pointer,
      direction: { x: -from.direction.x, y: -from.direction.y },
    }
    ctx.save()
    ctx.lineWidth = EDGE_WIDTH
    ctx.strokeStyle = muted
    ctx.stroke(edgeTypes[newEdgeType].getPath(from, to))
    ctx.restore()
  }
}

/** The node's color, or undefined when it's uncolored. */
function getNodeStroke(node: MindMapNode | undefined, tokens: ChromeTokens) {
  if (!node || node.appearance.colorMode === 'none') return undefined
  return tokens.nodeColor(node.appearance.color)
}

function createEdgeStroke(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  fromColor: string,
  toColor: string,
) {
  if (fromColor === toColor) return fromColor
  const gradient = ctx.createLinearGradient(from.x, from.y, to.x, to.y)
  gradient.addColorStop(0, fromColor)
  gradient.addColorStop(1, toColor)
  return gradient
}

type Stroke = string | CanvasGradient

/** A solid (or semantic-dashed) base, with bright dashes flowing from source to target. */
function drawFlowingEdge(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  {
    base,
    baseAlpha,
    baseWidth,
    baseDash,
    dashes,
    dashWidth,
    offset,
  }: {
    base: Stroke
    baseAlpha: number
    baseWidth: number
    baseDash: readonly number[]
    dashes: Stroke
    dashWidth: number
    offset: number
  },
) {
  ctx.save()
  ctx.lineWidth = baseWidth
  ctx.strokeStyle = base
  ctx.globalAlpha = baseAlpha
  if (baseDash.length > 0) ctx.setLineDash([...baseDash])
  ctx.stroke(path)
  ctx.restore()

  ctx.save()
  ctx.lineWidth = dashWidth
  ctx.strokeStyle = dashes
  ctx.setLineDash(FLOW_DASH)
  ctx.lineDashOffset = -offset
  ctx.stroke(path)
  ctx.restore()
}

/** Draws a crisp 5px directional arrowhead at `to.point` pointing opposite `to.direction`. */
function drawArrowhead(ctx: CanvasRenderingContext2D, to: Anchor, strokeColor: string, style: ArrowheadStyle) {
  const len = Math.hypot(to.direction.x, to.direction.y)
  if (len === 0) return
  const dx = to.direction.x / len
  const dy = to.direction.y / len
  const px = -dy
  const py = dx

  const tipX = to.point.x
  const tipY = to.point.y
  const baseX = tipX + dx * ARROW_LENGTH
  const baseY = tipY + dy * ARROW_LENGTH
  const w1x = baseX + px * ARROW_HALF_WIDTH
  const w1y = baseY + py * ARROW_HALF_WIDTH
  const w2x = baseX - px * ARROW_HALF_WIDTH
  const w2y = baseY - py * ARROW_HALF_WIDTH

  ctx.setLineDash([])
  ctx.beginPath()
  if (style === 'filled') {
    ctx.moveTo(tipX, tipY)
    ctx.lineTo(w1x, w1y)
    ctx.lineTo(w2x, w2y)
    ctx.closePath()
    ctx.fillStyle = strokeColor
    ctx.fill()
  } else {
    ctx.moveTo(w1x, w1y)
    ctx.lineTo(tipX, tipY)
    ctx.lineTo(w2x, w2y)
    ctx.strokeStyle = strokeColor
    ctx.lineWidth = 1.25
    ctx.stroke()
  }
}

function drawStubsAndDegreeCaps(
  ctx: CanvasRenderingContext2D,
  buckets: Iterable<StubBucket>,
  tokens: ChromeTokens,
) {
  ctx.save()
  ctx.font = `500 10px ${tokens.fontFamily}`
  ctx.textBaseline = 'middle'

  const stub = (anchor: Anchor | null, count: number, incoming: boolean) => {
    if (!anchor || count <= 0) return
    const { point, direction } = anchor
    const endX = point.x + direction.x * STUB_LENGTH
    const endY = point.y + direction.y * STUB_LENGTH
    ctx.strokeStyle = tokens.borderStrong
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(point.x, point.y)
    ctx.lineTo(endX, endY)
    ctx.stroke()
    drawDegreeCap(ctx, incoming ? '←' + count : count + '→', endX, endY, incoming ? 'right' : 'left', tokens)
  }

  for (const bucket of buckets) {
    ctx.globalAlpha = bucket.isDimmed ? DIMMED_EDGE_ALPHA : 0.85

    stub(bucket.inAnchor, bucket.inCount, true)
    stub(bucket.outAnchor, bucket.outCount, false)
  }
  ctx.restore()
}

function drawDegreeCap(
  ctx: CanvasRenderingContext2D,
  text: string,
  anchorX: number,
  anchorY: number,
  attachSide: 'left' | 'right',
  { surface, border: borderColor, muted }: ChromeTokens,
) {
  const padX = 3
  const height = 14
  const width = Math.ceil(ctx.measureText(text).width) + padX * 2
  const x = attachSide === 'right' ? anchorX - width : anchorX
  const y = anchorY - height / 2

  ctx.fillStyle = surface
  ctx.fillRect(x, y, width, height)
  ctx.strokeStyle = borderColor
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, width, height)
  ctx.fillStyle = muted
  ctx.textAlign = 'center'
  ctx.fillText(text, x + width / 2, anchorY + 0.5)
}

/**
 * The Hold-`X` X-Ray Aperture frame (0px radius monochrome + corner L-ticks).
 * Drawn apart from the edges, so that it can go above the nodes.
 */
export function drawApertureFrame(ctx: CanvasRenderingContext2D, aperture: Aperture, zoom: number) {
  const { borderStrong, foreground } = readChromeTokens(ctx.canvas)
  const invZoom = 1 / Math.max(zoom, 0.1)
  const x = aperture.center.x - aperture.halfSize
  const y = aperture.center.y - aperture.halfSize
  const size = aperture.halfSize * 2
  const tick = 6 * invZoom

  ctx.save()
  ctx.setLineDash([])
  ctx.strokeStyle = borderStrong
  ctx.lineWidth = 1 * invZoom
  ctx.strokeRect(x, y, size, size)

  ctx.strokeStyle = foreground
  ctx.lineWidth = 1.5 * invZoom
  ctx.beginPath()
  // Top-left L-tick
  ctx.moveTo(x, y + tick)
  ctx.lineTo(x, y)
  ctx.lineTo(x + tick, y)
  // Top-right L-tick
  ctx.moveTo(x + size - tick, y)
  ctx.lineTo(x + size, y)
  ctx.lineTo(x + size, y + tick)
  // Bottom-right L-tick
  ctx.moveTo(x + size, y + size - tick)
  ctx.lineTo(x + size, y + size)
  ctx.lineTo(x + size - tick, y + size)
  // Bottom-left L-tick
  ctx.moveTo(x + tick, y + size)
  ctx.lineTo(x, y + size)
  ctx.lineTo(x, y + size - tick)
  ctx.stroke()
  ctx.restore()
}

function drawLabel(ctx: CanvasRenderingContext2D, label: PendingLabel, tokens: ChromeTokens) {
  const { fontFamily, surface, foreground, muted, border } = tokens
  const { width, isHighlighted, text } = label
  ctx.save()
  ctx.font = `500 10px ${fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const x = label.x - width / 2
  const y = label.y - LABEL_HEIGHT / 2
  ctx.fillStyle = surface
  ctx.fillRect(x, y, width, LABEL_HEIGHT)
  ctx.strokeStyle = isHighlighted ? foreground : border
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, width, LABEL_HEIGHT)
  ctx.fillStyle = isHighlighted ? foreground : muted
  ctx.fillText(text, label.x, label.y + 0.5)
  ctx.restore()
}
