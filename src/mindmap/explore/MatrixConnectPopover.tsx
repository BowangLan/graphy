import { memo, useMemo, useState } from 'react'
import { RelationshipForm } from '../controls/RelationshipForm'
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover'
import * as ops from '../../graph/operations'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useGraph, useRun } from '../state/store'

export type MatrixConnectPopoverProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  fromNodeId: string | null
  toNodeId: string | null
  anchorPoint?: { x: number; y: number } | null
}

/** Controlled popover anchored at an empty Relation Matrix cell to wire two nodes in 2 clicks. */
export const MatrixConnectPopover = memo(function MatrixConnectPopover({
  open,
  onOpenChange,
  fromNodeId,
  toNodeId,
  anchorPoint,
}: MatrixConnectPopoverProps) {
  const document = useGraph((graph) => graph.document)
  const run = useRun()
  const finalFocus = useReturnFocus(open)

  const [swapped, setSwapped] = useState(false)
  const [customVerb, setCustomVerb] = useState('')
  const [prevPair, setPrevPair] = useState('')

  const pairKey = `${fromNodeId ?? ''}::${toNodeId ?? ''}::${open}`
  if (pairKey !== prevPair) {
    setPrevPair(pairKey)
    if (open) {
      setSwapped(false)
      setCustomVerb('')
    }
  }

  const actualFromId = swapped ? toNodeId : fromNodeId
  const actualToId = swapped ? fromNodeId : toNodeId

  const fromNode = useMemo(
    () => (actualFromId ? document.nodes.find((node) => node.id === actualFromId) : undefined),
    [document.nodes, actualFromId],
  )
  const toNode = useMemo(
    () => (actualToId ? document.nodes.find((node) => node.id === actualToId) : undefined),
    [document.nodes, actualToId],
  )

  const commitConnect = (verb: string) => {
    if (!actualFromId || !actualToId) return
    const ok = run(ops.connectNodes(actualFromId, actualToId, verb.trim()))
    if (ok) {
      onOpenChange(false)
    }
  }

  if (!anchorPoint || !fromNode || !toNode) return null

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
        title="Connect Entities"
        className="w-72 gap-2.5"
      >
        <RelationshipForm
          mode="matrix"
          from={fromNode}
          to={toNode}
          value={customVerb}
          onChange={setCustomVerb}
          onCommit={commitConnect}
          onSwap={() => setSwapped((prev) => !prev)}
        />
      </PopoverContent>
    </Popover>
  )
})
