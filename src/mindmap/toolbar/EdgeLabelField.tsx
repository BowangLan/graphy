import { memo } from 'react'
import { Input } from '../../components/ui/input'
import * as ops from '../../graph/operations'
import { useGraph, useRun } from '../state/store'

/** Edits the selected edge's label. Hidden when no edge is selected. */
export const EdgeLabelField = memo(function EdgeLabelField() {
  const run = useRun()
  const edge = useGraph(({ document, selection }) =>
    selection?.kind === 'edge'
      ? document.edges.find(({ id }) => id === selection.id)
      : undefined,
  )
  if (!edge) return null

  return (
    <div className="pointer-events-auto flex items-center gap-1.5 border border-border bg-surface px-2 py-1">
      <span className="text-sm text-muted">Relation</span>
      <Input
        aria-label="Relationship Label"
        placeholder="e.g. DEPENDS_ON"
        value={edge.label ?? ''}
        onChange={(event) => run(ops.setEdgeLabel(edge.id, event.target.value))}
        className="h-6 w-36 px-1.5 text-sm"
      />
    </div>
  )
})
