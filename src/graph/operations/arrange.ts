import { Effect } from 'effect'
import type { Point } from '../../geometry'
import { boundsOf, center } from '../geometry'
import { getNodeRect, type HeightOf } from '../layout'
import { layouts, type LayoutType } from '../layouts'
import { groupByEntityType } from '../layouts/shared'
import type { MindMapDocument } from '../model'
import { GraphEnvironment, type Operation } from '../operation'
import { applyNodePositions } from './positions'

/** Where `arrange` puts every node, for previewing it. */
export function computeArrangePositions(
  document: MindMapDocument,
  type: LayoutType,
  heightOf: HeightOf,
): Map<string, Point> {
  const targets = new Map<string, Point>()
  if (!document.nodes.length) return targets
  const groups = groupByEntityType(document.nodes, document.entityTypes)
  const rects = groups.map((group) =>
    group.map((node) => getNodeRect(node, heightOf)),
  )
  const points = layouts[type](rects)
  const placed = rects.flatMap((group, i) =>
    group.map((rect, j) => ({ ...rect, ...points[i][j] })),
  )
  const from = center(boundsOf(placed))
  const to = center(boundsOf(rects.flat()))

  groups.flat().forEach((node, index) => {
    targets.set(node.id, {
      x: placed[index].x + to.x - from.x,
      y: placed[index].y + to.y - from.y,
    })
  })
  return targets
}

/** Arranges every node, keeping the map centered where it was. */
export const arrange = (type: LayoutType): Operation =>
  Effect.fnUntraced(function* (state) {
    const { heightOf } = yield* GraphEnvironment
    return applyNodePositions(
      state,
      computeArrangePositions(state.document, type, heightOf),
    )
  })

export type NodeAlignment =
  | 'left'
  | 'center'
  | 'right'
  | 'top'
  | 'middle'
  | 'bottom'

/** Aligns two or more nodes along the requested edge or centerline. */
export const alignNodes = (
  ids: readonly string[],
  alignment: NodeAlignment,
): Operation =>
  Effect.fnUntraced(function* (state) {
    const idSet = new Set(ids)
    const nodes = state.document.nodes.filter((node) => idSet.has(node.id))
    if (nodes.length < 2) return state
    const { heightOf } = yield* GraphEnvironment
    const entries = nodes.map((node) => ({
      node,
      rect: getNodeRect(node, heightOf),
    }))
    const bounds = boundsOf(entries.map(({ rect }) => rect))
    const targets = new Map<string, Point>()
    for (const { node, rect } of entries) {
      let x = node.x
      let y = node.y
      switch (alignment) {
        case 'left':
          x = bounds.x
          break
        case 'center':
          x = bounds.x + (bounds.width - rect.width) / 2
          break
        case 'right':
          x = bounds.x + bounds.width - rect.width
          break
        case 'top':
          y = bounds.y
          break
        case 'middle':
          y = bounds.y + (bounds.height - rect.height) / 2
          break
        case 'bottom':
          y = bounds.y + bounds.height - rect.height
          break
      }
      targets.set(node.id, { x: Math.round(x), y: Math.round(y) })
    }
    return applyNodePositions(state, targets)
  })

/** Distributes three or more nodes evenly between their outermost bounds. */
export const distributeNodes = (
  ids: readonly string[],
  axis: 'horizontal' | 'vertical',
): Operation =>
  Effect.fnUntraced(function* (state) {
    const idSet = new Set(ids)
    const nodes = state.document.nodes.filter((node) => idSet.has(node.id))
    if (nodes.length < 3) return state
    const { heightOf } = yield* GraphEnvironment
    const entries = nodes
      .map((node) => ({ node, rect: getNodeRect(node, heightOf) }))
      .sort((a, b) =>
        axis === 'horizontal'
          ? a.rect.x - b.rect.x || a.rect.y - b.rect.y
          : a.rect.y - b.rect.y || a.rect.x - b.rect.x,
      )

    const first = entries[0].rect
    const last = entries[entries.length - 1].rect
    const spanStart = axis === 'horizontal' ? first.x : first.y
    const spanEnd =
      axis === 'horizontal' ? last.x + last.width : last.y + last.height
    const totalSize = entries.reduce(
      (sum, { rect }) => sum + (axis === 'horizontal' ? rect.width : rect.height),
      0,
    )
    const gap = (spanEnd - spanStart - totalSize) / (entries.length - 1)

    const targets = new Map<string, Point>()
    let cursor = spanStart
    for (const { node, rect } of entries) {
      if (axis === 'horizontal') {
        targets.set(node.id, { x: Math.round(cursor), y: node.y })
        cursor += rect.width + gap
      } else {
        targets.set(node.id, { x: node.x, y: Math.round(cursor) })
        cursor += rect.height + gap
      }
    }
    return applyNodePositions(state, targets)
  })
