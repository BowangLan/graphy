import type { Point } from '../../geometry'
import type { Anchor } from '../../graph/geometry'
import { getEndAnchor, type HeightOf } from '../../graph/layout'
import type {
  EdgeEnd,
  EdgeType,
  MindMapDocument,
  MindMapNode,
  Selection,
} from '../../graph/model'
import { edgeTypes } from './edge-types'
import { FLOW_DASH } from './flow'
import { createHighlightTest, type Hovered } from './highlight'

const EDGE_WIDTH = 1.5
const HIGHLIGHT_EDGE_WIDTH = 2

/** The loose end of an edge being dragged out of a port. */
export type Connection = { from: EdgeEnd; pointer: Point }

type Scene = {
  map: MindMapDocument
  selection: Selection
  hovered: Hovered
  connection: Connection | null
  /** For the edge being dragged. */
  newEdgeType: EdgeType
  /** How far the dashes have moved. */
  flowOffset: number
  heightOf: HeightOf
}

/** Reads a color token, such as `border-strong`. */
type GetColor = (name: string) => string

export function drawEdges(ctx: CanvasRenderingContext2D, scene: Scene) {
  const {
    map,
    selection,
    hovered,
    connection,
    newEdgeType,
    flowOffset,
    heightOf,
  } = scene
  const style = getComputedStyle(ctx.canvas)
  const color: GetColor = (name) =>
    style.getPropertyValue(`--color-${name}`).trim()
  const isHighlightedEdge = createHighlightTest(selection, hovered)
  const nodeById = new Map(map.nodes.map((node) => [node.id, node]))
  const defaultStroke = color('border-strong')
  const foreground = color('foreground')

  for (const edge of map.edges) {
    const from = getEndAnchor(map, edge.from, heightOf)
    const to = getEndAnchor(map, edge.to, heightOf)
    if (!from || !to) continue
    const spec = edgeTypes[edge.type]
    const path = spec.getPath(from, to)
    const isSelected = selection?.kind === 'edge' && selection.id === edge.id
    const isHighlighted = isHighlightedEdge(edge)

    if (isHighlighted) {
      const fromNode = nodeById.get(edge.from.nodeId)
      const toNode = nodeById.get(edge.to.nodeId)
      const strokeWith = (fallback: string) =>
        createEdgeStroke(
          ctx,
          from.point,
          to.point,
          getNodeStroke(fromNode, color) ?? fallback,
          getNodeStroke(toNode, color) ?? fallback,
        )
      const isColored =
        fromNode?.appearance.colorMode !== 'none' ||
        toNode?.appearance.colorMode !== 'none'
      drawFlowingEdge(ctx, path, {
        base: strokeWith(defaultStroke),
        baseAlpha: isColored ? 0.35 : 1,
        dashes: strokeWith(foreground),
        offset: flowOffset,
      })
    } else {
      ctx.lineWidth = EDGE_WIDTH
      ctx.strokeStyle = isSelected ? foreground : defaultStroke
      ctx.stroke(path)
    }

    if (edge.label) {
      drawLabel(ctx, edge.label, spec.getMidpoint(from, to), {
        fontFamily: style.fontFamily,
        isHighlighted: isSelected || isHighlighted,
        color,
      })
    }
  }

  const from = connection && getEndAnchor(map, connection.from, heightOf)
  if (from) {
    const to: Anchor = {
      point: connection.pointer,
      direction: { x: -from.direction.x, y: -from.direction.y },
    }
    ctx.lineWidth = EDGE_WIDTH
    ctx.strokeStyle = color('muted')
    ctx.stroke(edgeTypes[newEdgeType].getPath(from, to))
  }
}

/** The node's color, or undefined when it's uncolored. */
function getNodeStroke(node: MindMapNode | undefined, color: GetColor) {
  if (!node || node.appearance.colorMode === 'none') return undefined
  return color(`node-${node.appearance.color}`) || undefined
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

/** A solid base, with bright dashes flowing from source to target. */
function drawFlowingEdge(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  {
    base,
    baseAlpha,
    dashes,
    offset,
  }: { base: Stroke; baseAlpha: number; dashes: Stroke; offset: number },
) {
  ctx.save()
  ctx.lineWidth = EDGE_WIDTH
  ctx.strokeStyle = base
  ctx.globalAlpha = baseAlpha
  ctx.stroke(path)
  ctx.restore()

  ctx.save()
  ctx.lineWidth = HIGHLIGHT_EDGE_WIDTH
  ctx.strokeStyle = dashes
  ctx.setLineDash(FLOW_DASH)
  ctx.lineDashOffset = -offset
  ctx.stroke(path)
  ctx.restore()
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  label: string,
  middle: Point,
  {
    fontFamily,
    isHighlighted,
    color,
  }: { fontFamily: string; isHighlighted: boolean; color: GetColor },
) {
  ctx.font = `500 10px ${fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const padX = 4
  const height = 16
  const width = ctx.measureText(label).width + padX * 2
  const x = middle.x - width / 2
  const y = middle.y - height / 2
  ctx.fillStyle = color('surface')
  ctx.fillRect(x, y, width, height)
  ctx.strokeStyle = color(isHighlighted ? 'foreground' : 'border')
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, width, height)
  ctx.fillStyle = color(isHighlighted ? 'foreground' : 'muted')
  ctx.fillText(label, middle.x, middle.y + 0.5)
}
