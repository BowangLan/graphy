import { findPairEdge } from './explore-helpers'
import { memo, useMemo, useState } from 'react'
import { RelationshipForm } from '../controls/RelationshipForm'
import { Button } from '../../components/ui/button'
import { StripButton } from './StripButton'
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover'
import * as ops from '../../graph/operations'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useGraph, useRun } from '../state/store'

export type ConnectPairPopoverProps = {
  fromId: string
  toId: string
}

/** Contextual popover in the Selection Dock for connecting two selected nodes with a verb. */
export const ConnectPairPopover = memo(function ConnectPairPopover({ fromId, toId }: ConnectPairPopoverProps) {
  const document = useGraph((graph) => graph.document)
  const run = useRun()
  const [open, setOpen] = useState(false)
  const finalFocus = useReturnFocus(open)
  const [swapped, setSwapped] = useState(false)
  const [verb, setVerb] = useState('')

  const actualFromId = swapped ? toId : fromId
  const actualToId = swapped ? fromId : toId

  const fromNode = useMemo(() => document.nodes.find((n) => n.id === actualFromId), [document.nodes, actualFromId])
  const toNode = useMemo(() => document.nodes.find((n) => n.id === actualToId), [document.nodes, actualToId])

  const existingEdge = useMemo(() => findPairEdge(document, fromId, toId), [document, fromId, toId])

  const commit = (chosenVerb: string) => {
    const ok = run(ops.connectNodes(actualFromId, actualToId, chosenVerb.trim()))
    if (ok) {
      setVerb('')
      setOpen(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<StripButton className="px-2.5" />}>Connect</PopoverTrigger>
      <PopoverContent
        side="top"
        align="center"
        sideOffset={8}
        finalFocus={finalFocus}
        title={existingEdge ? 'Already Connected' : 'Connect Nodes'}
        className="w-72 gap-2.5"
      >
        {existingEdge ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted">
              These nodes already share an edge
              {existingEdge.label ? ` (${existingEdge.label})` : ''}.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="small"
              onClick={() => {
                run(ops.reverseEdge(existingEdge.id))
                setOpen(false)
              }}
            >
              Reverse Direction
            </Button>
          </div>
        ) : (
          <RelationshipForm
            mode="pair"
            from={fromNode}
            to={toNode}
            value={verb}
            onChange={setVerb}
            onCommit={commit}
            onSwap={() => setSwapped((prev) => !prev)}
          />
        )}
      </PopoverContent>
    </Popover>
  )
})
