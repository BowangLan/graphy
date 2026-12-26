import { useLayoutEffect, useState } from 'react'
import type { HeightOf } from '../../graph/layout'
import type { MindMapNode } from '../../graph/model'

export type CardHeights = {
  /** Without the unfolded card, whose height here is from before it unfolded. */
  collapsed: ReadonlyMap<string, number>
  unfolded: number | undefined
}

type Options = {
  heightOf: HeightOf
  nodes: readonly MindMapNode[]
  unfoldedNodeId: string | null
  /** Whether anything is laid out by these heights. */
  enabled: boolean
}

/**
 * Card heights for layouts to use while rendering. Only measures: layouts turn
 * the heights into a placement, and the map keeps its own positions.
 */
export function useCollapsedCardHeights({
  heightOf,
  nodes,
  unfoldedNodeId,
  enabled,
}: Options): CardHeights {
  const [heights, setHeights] = useState<CardHeights>({
    collapsed: new Map(),
    unfolded: undefined,
  })

  // Cards can grow for many reasons, like wrapped labels, so this measures them
  // after every render, and before paint so stale spacing never shows.
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!enabled) return
    let collapsed: Map<string, number> | null = null
    for (const { id } of nodes) {
      const height = id === unfoldedNodeId ? undefined : heightOf(id)
      // Hidden cards have no height, so keep the last one.
      if (height === undefined || heights.collapsed.get(id) === height) continue
      collapsed ??= new Map(heights.collapsed)
      collapsed.set(id, height)
    }
    const unfolded = unfoldedNodeId ? heightOf(unfoldedNodeId) : undefined
    if (collapsed || unfolded !== heights.unfolded) {
      // oxlint-disable-next-line react/set-state-in-effect
      setHeights({ collapsed: collapsed ?? heights.collapsed, unfolded })
    }
  })

  return heights
}
