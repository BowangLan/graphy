import { useLayoutEffect, useRef, useState } from 'react'
import type { Point } from '../../geometry'
import type { HeightOf } from '../../graph/layout'
import { columnsLayout } from '../../graph/layouts/columns'
import { groupByEntityType } from '../../graph/layouts/shared'
import type { NodeType } from '../../graph/model'
import { getNodeSpec } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import type { ExploreMode, GraphViewConfig } from '../state/explore'
import { useGraph, useMindMapStore } from '../state/store'

/** Read card heights after React commits the new rows, before the canvas paints. */
export function useCollapsedCardHeights(
  heightOf: HeightOf,
  contentKey: string,
  managedLayout: ExploreMode | GraphViewConfig,
  columns: boolean,
  hiddenTypes: ReadonlySet<NodeType>,
) {
  const store = useMindMapStore()
  const editing = useGraph((graph) => graph.editing?.id)
  const [heights, setHeights] = useState('')
  const previousStacks = useRef(new Map<NodeType, string>())
  useLayoutEffect(() => {
    const { graph, run } = store.getState()
    const { entityTypes, nodes } = graph.document
    const configured = new Set(
      entityTypes
        ?.filter((type) => type.collapsedAttributes !== undefined)
        .map((type) => type.type),
    )
    if (!configured.size || (!managedLayout && (!columns || editing))) return
    const measured: number[] = []
    const positions = new Map<string, Point>()
    for (const group of groupByEntityType(nodes, entityTypes)) {
      const first = group[0]
      if (
        first.type === 'text' ||
        !configured.has(first.type) ||
        hiddenTypes.has(first.type)
      )
        continue
      const { size } = getNodeSpec(first.type)
      if (!managedLayout) group.sort((a, b) => a.y - b.y)
      const sizes = group.map((node) => ({
        ...size,
        height: heightOf(node.id) ?? size.height,
      }))
      if (managedLayout) {
        measured.push(...sizes.map((size) => size.height))
      } else if (
        group.length > 1 &&
        group.every((node) => node.x === first.x)
      ) {
        const signature = JSON.stringify(
          group.map((node, index) => [node.id, sizes[index].height]),
        )
        if (previousStacks.current.get(first.type) === signature) continue
        previousStacks.current.set(first.type, signature)
        // Preserve the top and order of an existing stack. Never arrange free-form nodes.
        const [points] = columnsLayout([sizes])
        group.forEach((node, index) => {
          positions.set(node.id, {
            x: node.x,
            y: group[0].y + points[index].y - points[0].y,
          })
        })
      }
    }
    if (positions.size) run(ops.shiftLayout({ kind: 'positions', positions }))
    // The DOM is the source of truth for wrapped labels and attribute rows.
    // Synchronize before paint so the layout never draws stale row spacing.
    // oxlint-disable-next-line react/set-state-in-effect
    setHeights(measured.join(','))
  }, [
    store,
    heightOf,
    contentKey,
    editing,
    managedLayout,
    columns,
    hiddenTypes,
  ])
  return heights
}
