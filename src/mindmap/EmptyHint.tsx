import { memo } from 'react'
import { useGraph } from './state/store'

/** Shown while the map has no nodes. */
export const EmptyHint = memo(function EmptyHint() {
  const isEmpty = useGraph(({ document }) => document.nodes.length === 0)
  if (!isEmpty) return null

  return (
    <p className="pointer-events-none fixed inset-0 flex items-center justify-center text-base text-muted">
      Double-click to add a node
    </p>
  )
})
