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

export type MatrixConnectPopoverProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  fromNodeId: string | null
  toNodeId: string | null
  anchorPoint?: { x: number; y: number } | null
  onConnected?: () => void
}

/** Controlled popover anchored at an empty Relation Matrix cell to wire two nodes in 2 clicks. */
export const MatrixConnectPopover = memo(function MatrixConnectPopover({
  open,
  onOpenChange,
  fromNodeId,
  toNodeId,
  anchorPoint,
  onConnected,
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
    () =>
      actualFromId
        ? document.nodes.find((node) => node.id === actualFromId)
        : undefined,
    [document.nodes, actualFromId],
  )
  const toNode = useMemo(
    () =>
      actualToId
        ? document.nodes.find((node) => node.id === actualToId)
        : undefined,
    [document.nodes, actualToId],
  )

  const suggestedVerbs = useMemo(() => {
    if (!fromNode || !toNode) return []
    const ranked: string[] = []
    const seen = new Set<string>()

    const predicted = predictNextPatterns(document, fromNode.type, 'out')
    // Exact (fromType -> toType) matches first.
    for (const pattern of predicted) {
      if (pattern.targetType === toNode.type && pattern.verb && !seen.has(pattern.verb)) {
        seen.add(pattern.verb)
        ranked.push(pattern.verb)
      }
    }
    // Other frequent outgoing verbs from `fromNode.type`.
    for (const pattern of predicted) {
      if (pattern.verb && !seen.has(pattern.verb)) {
        seen.add(pattern.verb)
        ranked.push(pattern.verb)
      }
    }
    // Fallback to top verbs across the document.
    for (const { label } of getEdgeVerbCounts(document)) {
      if (!seen.has(label)) {
        seen.add(label)
        ranked.push(label)
      }
    }
    return ranked.slice(0, 6)
  }, [document, fromNode, toNode])

  const commitConnect = (verb: string) => {
    if (!actualFromId || !actualToId) return
    const ok = run(ops.connectNodes(actualFromId, actualToId, verb.trim()))
    if (ok) {
      onConnected?.()
      onOpenChange(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    commitConnect(customVerb)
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
        <div className="flex items-center justify-between gap-2 border border-border bg-background px-2 py-1.5 text-xs">
          <div className="flex min-w-0 items-center gap-1.5">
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

        {suggestedVerbs.length > 0 && (
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted">Suggested Verbs</span>
            <div className="flex flex-wrap gap-1">
              {suggestedVerbs.map((verb) => (
                <button
                  key={verb}
                  type="button"
                  onClick={() => commitConnect(verb)}
                  className="h-7 border border-border bg-background px-2 text-xs text-foreground transition-colors hover:border-border-strong hover:bg-hover"
                >
                  {verb}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
          <Input
            aria-label="Custom Relationship Verb"
            value={customVerb}
            onChange={(event) => setCustomVerb(event.target.value)}
            placeholder="Custom verb…"
            className="h-7 flex-1 text-xs"
          />
          <Button type="submit" variant="primary" size="small">
            Connect
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
})
