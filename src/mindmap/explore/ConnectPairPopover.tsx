import { memo, useMemo, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import * as ops from '../../graph/operations'
import {
  getEdgeVerbCounts,
  getNodeDisplayLabel,
  predictNextPatterns,
} from '../../graph/queries'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useGraph, useRun } from '../state/store'

export type ConnectPairPopoverProps = {
  fromId: string
  toId: string
}

/** Contextual popover in the Selection Dock for connecting two selected nodes with a verb. */
export const ConnectPairPopover = memo(function ConnectPairPopover({
  fromId,
  toId,
}: ConnectPairPopoverProps) {
  const document = useGraph((graph) => graph.document)
  const run = useRun()
  const [open, setOpen] = useState(false)
  const finalFocus = useReturnFocus(open)
  const [swapped, setSwapped] = useState(false)
  const [verb, setVerb] = useState('')

  const actualFromId = swapped ? toId : fromId
  const actualToId = swapped ? fromId : toId

  const fromNode = useMemo(
    () => document.nodes.find((n) => n.id === actualFromId),
    [document.nodes, actualFromId],
  )
  const toNode = useMemo(
    () => document.nodes.find((n) => n.id === actualToId),
    [document.nodes, actualToId],
  )

  const existingEdge = useMemo(
    () =>
      document.edges.find(
        (edge) =>
          (edge.from.nodeId === fromId && edge.to.nodeId === toId) ||
          (edge.from.nodeId === toId && edge.to.nodeId === fromId),
      ),
    [document.edges, fromId, toId],
  )

  const suggestedVerbs = useMemo(() => {
    if (!fromNode || !toNode) return []
    const ranked: string[] = []
    const seen = new Set<string>()
    for (const p of predictNextPatterns(document, fromNode.type, 'out')) {
      if (p.targetType === toNode.type && p.verb && !seen.has(p.verb)) {
        seen.add(p.verb)
        ranked.push(p.verb)
      }
    }
    for (const p of predictNextPatterns(document, fromNode.type, 'out')) {
      if (p.verb && !seen.has(p.verb)) {
        seen.add(p.verb)
        ranked.push(p.verb)
      }
    }
    for (const { label } of getEdgeVerbCounts(document)) {
      if (!seen.has(label)) {
        seen.add(label)
        ranked.push(label)
      }
    }
    return ranked.slice(0, 6)
  }, [document, fromNode, toNode])

  const commit = (chosenVerb: string) => {
    const ok = run(ops.connectNodes(actualFromId, actualToId, chosenVerb.trim()))
    if (ok) {
      setVerb('')
      setOpen(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    commit(verb)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="small"
            onMouseDown={(event) => event.preventDefault()}
            className="h-8 border-0 px-2.5 text-xs"
          />
        }
      >
        Connect
      </PopoverTrigger>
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
          <>
            {fromNode && toNode && (
              <div className="flex items-center justify-between gap-2 border border-border bg-background px-2 py-1 text-xs">
                <div className="flex min-w-0 items-center gap-1">
                  <span className="truncate text-foreground">
                    {getNodeDisplayLabel(fromNode)}
                  </span>
                  <span className="shrink-0 text-muted">→</span>
                  <span className="truncate text-foreground">
                    {getNodeDisplayLabel(toNode)}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="small"
                  onClick={() => setSwapped((prev) => !prev)}
                  className="h-5 shrink-0 px-1.5 text-xs"
                >
                  Swap
                </Button>
              </div>
            )}

            {suggestedVerbs.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {suggestedVerbs.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => commit(item)}
                    className="h-6 border border-border bg-background px-1.5 text-xs text-foreground transition-colors hover:border-border-strong hover:bg-hover"
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
              <Input
                aria-label="Relationship Verb"
                value={verb}
                onChange={(event) => setVerb(event.target.value)}
                placeholder="Verb (optional)"
                className="h-7 flex-1 text-xs"
                autoFocus
              />
              <Button type="submit" variant="primary" size="small">
                Connect
              </Button>
            </form>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
})
