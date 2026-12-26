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
    () =>
      edgeId
        ? document.edges.find((candidate) => candidate.id === edgeId)
        : undefined,
    [document.edges, edgeId],
  )
  const fromNode = useMemo(
    () =>
      edge
        ? document.nodes.find((node) => node.id === edge.from.nodeId)
        : undefined,
    [document.nodes, edge],
  )
  const toNode = useMemo(
    () =>
      edge
        ? document.nodes.find((node) => node.id === edge.to.nodeId)
        : undefined,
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

  const suggestedVerbs = useMemo(() => {
    if (!fromNode || !toNode) return []
    const ranked: string[] = []
    const seen = new Set<string>()
    const predicted = predictNextPatterns(document, fromNode.type, 'out')
    for (const pattern of predicted) {
      if (
        pattern.targetType === toNode.type &&
        pattern.verb &&
        !seen.has(pattern.verb)
      ) {
        seen.add(pattern.verb)
        ranked.push(pattern.verb)
      }
    }
    for (const pattern of predicted) {
      if (pattern.verb && !seen.has(pattern.verb)) {
        seen.add(pattern.verb)
        ranked.push(pattern.verb)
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

  if (!anchorPoint || !edge) return null

  const commit = (nextLabel: string) => {
    run(ops.setEdgeLabel(edge.id, nextLabel))
    onOpenChange(false)
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    commit(value)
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
        {fromNode && toNode && (
          <div className="flex min-w-0 items-center gap-1.5 border border-border bg-background px-2 py-1 text-xs">
            <span className="truncate text-foreground">
              {getNodeDisplayLabel(fromNode)}
            </span>
            <span className="shrink-0 text-muted">→</span>
            <span className="truncate text-foreground">
              {getNodeDisplayLabel(toNode)}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
          <Input
            autoFocus
            aria-label="Relationship Label"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="e.g. DEPENDS_ON"
            className="h-7 flex-1 text-xs"
          />
          <Button type="submit" variant="primary" size="small">
            Save
          </Button>
        </form>

        {suggestedVerbs.length > 0 && (
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted">Suggested Verbs</span>
            <div className="flex flex-wrap gap-1">
              {suggestedVerbs.map((verb) => (
                <button
                  key={verb}
                  type="button"
                  onClick={() => commit(verb)}
                  className="h-7 border border-border bg-background px-2 text-xs text-foreground transition-colors hover:border-border-strong hover:bg-hover"
                >
                  {verb}
                </button>
              ))}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
})
