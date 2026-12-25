import { memo, useMemo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { Checkbox } from '../../components/ui/checkbox'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { ChevronDownIcon } from '../../components/ui/icons'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import { getEdgeVerbCounts } from '../../graph/queries'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useGraph } from '../state/store'

const DEPTH_OPTIONS: readonly { value: '1' | '2' | '3'; label: string }[] = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: '3', label: '3' },
]

const DIRECTION_OPTIONS: readonly {
  value: 'in' | 'both' | 'out'
  label: string
}[] = [
  { value: 'in', label: 'Incoming' },
  { value: 'both', label: 'Both' },
  { value: 'out', label: 'Outgoing' },
]

export type HopsExpandPopoverProps = {
  seedIds: readonly string[]
  onExpandHops: (
    seedIds: readonly string[],
    hops: 1 | 2 | 3,
    direction: 'in' | 'out' | 'both',
    verbs?: readonly string[],
  ) => void
}

/** Contextual popover for parameterized multi-hop neighborhood expansion from the Selection Dock. */
export const HopsExpandPopover = memo(function HopsExpandPopover({
  seedIds,
  onExpandHops,
}: HopsExpandPopoverProps) {
  const document = useGraph((graph) => graph.document)
  const [open, setOpen] = useState(false)
  const finalFocus = useReturnFocus(open)

  const [depth, setDepth] = useState<'1' | '2' | '3'>('2')
  const [direction, setDirection] = useState<'in' | 'both' | 'out'>('both')
  const [selectedVerbs, setSelectedVerbs] = useState<ReadonlySet<string>>(
    () => new Set(),
  )

  const verbs = useMemo(() => getEdgeVerbCounts(document), [document])

  const toggleVerb = (label: string) => {
    setSelectedVerbs((prev) => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }

  const handleApply = () => {
    const hops = Number(depth) as 1 | 2 | 3
    const verbList = selectedVerbs.size > 0 ? [...selectedVerbs] : undefined
    onExpandHops(seedIds, hops, direction, verbList)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="small"
            onMouseDown={(event) => event.preventDefault()}
            className="h-8 border-0 px-2 text-xs"
          />
        }
      >
        <span>Hops</span>
        <ChevronDownIcon width={11} height={11} />
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="center"
        sideOffset={8}
        finalFocus={finalFocus}
        title="Expand Neighborhood"
        className="w-72 gap-2.5"
      >
        <ChoiceGroup
          label="Depth"
          options={DEPTH_OPTIONS}
          value={depth}
          onValueChange={setDepth}
          className="grid grid-cols-3 gap-1"
        />

        <ChoiceGroup
          label="Direction"
          options={DIRECTION_OPTIONS}
          value={direction}
          onValueChange={setDirection}
          className="grid grid-cols-3 gap-1"
          optionClassName="text-xs"
        />

        {verbs.length > 0 && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted">
                Filter Verbs (Optional)
              </span>
              {selectedVerbs.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedVerbs(new Set())}
                  className="text-xs text-muted hover:text-foreground"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex max-h-32 flex-col gap-1 overflow-y-auto border border-border bg-background p-1.5">
              {verbs.map(({ label, count }) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-2 px-1"
                >
                  <Checkbox
                    checked={selectedVerbs.has(label)}
                    onCheckedChange={() => toggleVerb(label)}
                    label={<span className="truncate text-xs">{label}</span>}
                    className="min-w-0 flex-1"
                  />
                  <span className="text-xs text-muted tabular-nums">
                    {count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <Button
          type="button"
          variant="primary"
          size="small"
          onClick={handleApply}
          className="w-full"
        >
          Apply Expansion
        </Button>
      </PopoverContent>
    </Popover>
  )
})
