import type { Rect, Size } from '../../geometry'
import { boundsOf } from '../../graph/geometry'
import { computeSheetColumnsLayout } from '../../graph/layouts'
import {
  isEntityNodeType,
  type EntityNodeType,
  type MindMapDocument,
  type MindMapNode,
} from '../../graph/model'
import type { GraphViewConfig } from '../state/explore'

export const SHEET_ROW_HEIGHT = 38

/** Resolve each visible column independently, including explicit ungrouped overrides. */
export function computeGraphColumns(
  doc: MindMapDocument,
  spec: GraphViewConfig,
  sizeOf: (node: MindMapNode) => Size,
) {
  const unfoldedTypes = new Set<EntityNodeType>()
  const gridTypes = new Set<EntityNodeType>()
  const groupBy = new Map<EntityNodeType, string>()
  const sortBy = new Map<EntityNodeType, { key: string; dir: 'asc' | 'desc' }>()
  for (const { type, defaultGroupBy } of doc.entityTypes ?? []) {
    const column = spec.columns?.[type]
    if (column?.view === 'table') {
      unfoldedTypes.add(type)
      if (column.sort) sortBy.set(type, column.sort)
    }
    if (column?.view === 'grid') gridTypes.add(type)
    const key = column?.groupBy === undefined ? defaultGroupBy : column.groupBy
    if (key) groupBy.set(type, key)
  }

  const measure = (node: MindMapNode) => {
    const size = sizeOf(node)
    return isEntityNodeType(node.type) && unfoldedTypes.has(node.type)
      ? { ...size, height: SHEET_ROW_HEIGHT }
      : size
  }
  const result = computeSheetColumnsLayout(
    doc,
    { unfoldedTypes, gridTypes, groupBy, sortBy },
    measure,
  )

  const rects: Rect[] = []
  for (const header of result.headers) {
    const bar = header.isUnfolded ? 32 : 0
    const { rect } = header
    rects.push({ ...rect, y: rect.y - bar, height: rect.height + bar })
    for (const band of header.bands ?? []) rects.push(band.rect)
    if (header.footerRect) rects.push(header.footerRect)
  }
  for (const node of doc.nodes) {
    const point = result.positions.get(node.id)
    if (point) rects.push({ ...point, ...measure(node) })
  }
  return { ...result, sortBy, bounds: rects.length ? boundsOf(rects) : null }
}
