import { memo, useMemo, useState } from 'react'
import { RelationshipForm } from './RelationshipForm'
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover'
import * as ops from '../../graph/operations'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useGraph, useRun } from '../state/store'

export type EdgeLabelPopoverProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  edgeId: string | null
  anchorPoint: { x: number; y: number } | null
}

/** Cursor-anchored popover for editing or adding an edge relationship label. */
export const EdgeLabelPopover = memo(function EdgeLabelPopover({
  open,
  onOpenChange,
  edgeId,
  anchorPoint,
}: EdgeLabelPopoverProps) {
  const document = useGraph((graph) => graph.document)
  const run = useRun()
  const finalFocus = useReturnFocus(open)

  const edge = useMemo(
    () => (edgeId ? document.edges.find((candidate) => candidate.id === edgeId) : undefined),
    [document.edges, edgeId],
  )
  const fromNode = useMemo(
    () => (edge ? document.nodes.find((node) => node.id === edge.from.nodeId) : undefined),
    [document.nodes, edge],
  )
  const toNode = useMemo(
    () => (edge ? document.nodes.find((node) => node.id === edge.to.nodeId) : undefined),
    [document.nodes, edge],
  )

  const [value, setValue] = useState('')
  const [prevKey, setPrevKey] = useState('')

  const stateKey = `${edgeId ?? ''}::${open}`
  if (stateKey !== prevKey) {
    setPrevKey(stateKey)
    if (open) {
      setValue(edge?.label ?? '')
    }
  }

  if (!anchorPoint || !edge) return null

  const commit = (nextLabel: string) => {
    run(ops.setEdgeLabel(edge.id, nextLabel))
    onOpenChange(false)
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={<span aria-hidden="true" />}
        className="pointer-events-none fixed size-0"
        style={{ left: anchorPoint.x, top: anchorPoint.y }}
      />
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={6}
        finalFocus={finalFocus}
        title={edge.label ? 'Edit Relation Label' : 'Add Relation Label'}
        className="w-72 gap-2.5"
      >
        <RelationshipForm
          mode="label"
          from={fromNode}
          to={toNode}
          value={value}
          onChange={setValue}
          onCommit={commit}
        />
      </PopoverContent>
    </Popover>
  )
})
