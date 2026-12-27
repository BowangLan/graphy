import { memo, useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover'
import type { Point } from '../../geometry'
import * as ops from '../../graph/operations'
import type { MatrixConnectAnchor } from '../hooks/use-explore-controller'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useGraph, useRun } from '../state/store'
import { RelationshipForm } from './RelationshipForm'

export type EdgeLabelAnchor = { edgeId: string; anchorPoint: Point }
type Target = EdgeLabelAnchor | MatrixConnectAnchor

/** A canvas-anchored editor for an existing edge or an empty matrix cell. */
export const RelationshipPopover = memo(function RelationshipPopover({
  target,
  onClose,
}: {
  target: Target | null
  onClose: () => void
}) {
  const finalFocus = useReturnFocus(!!target)
  if (!target) return null
  const key = 'edgeId' in target ? target.edgeId : JSON.stringify([target.fromNodeId, target.toNodeId])
  return <Editor key={key} target={target} onClose={onClose} finalFocus={finalFocus} />
})

function Editor({
  target,
  onClose,
  finalFocus,
}: {
  target: Target
  onClose: () => void
  finalFocus: ReturnType<typeof useReturnFocus>
}) {
  const run = useRun()
  const document = useGraph((graph) => graph.document)
  const editing = 'edgeId' in target
  const edge = editing ? document.edges.find(({ id }) => id === target.edgeId) : undefined
  const [value, setValue] = useState(edge?.label ?? '')
  const [swapped, setSwapped] = useState(false)
  const source = editing ? edge?.from.nodeId : target.fromNodeId
  const destination = editing ? edge?.to.nodeId : target.toNodeId
  const from = document.nodes.find(({ id }) => id === (swapped ? destination : source))
  const to = document.nodes.find(({ id }) => id === (swapped ? source : destination))
  if (editing ? !edge : !from || !to) return null

  const commit = (label: string) => {
    if (edge) {
      run(ops.setEdgeLabel(edge.id, label))
      onClose()
    } else if (from && to && run(ops.connectNodes(from.id, to.id, label.trim()))) onClose()
  }

  const { x, y } = target.anchorPoint
  return (
    <Popover
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <PopoverTrigger
        render={<span aria-hidden="true" />}
        className="pointer-events-none fixed size-0"
        style={{ left: x, top: y }}
      />
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={6}
        finalFocus={finalFocus}
        title={edge ? (edge.label ? 'Edit Relation Label' : 'Add Relation Label') : 'Connect Entities'}
        className="w-72 gap-2.5"
      >
        <RelationshipForm
          mode={editing ? 'label' : 'matrix'}
          from={from}
          to={to}
          value={value}
          onChange={setValue}
          onCommit={commit}
          onSwap={editing ? undefined : () => setSwapped(!swapped)}
        />
      </PopoverContent>
    </Popover>
  )
}
