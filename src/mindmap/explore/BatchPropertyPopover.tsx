import {
  memo,
  useMemo,
  useState,
  type FormEvent,
  type ReactElement,
} from 'react'
import { Button } from '../../components/ui/button'
import { Field } from '../../components/ui/field'
import { Input } from '../../components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import { findAttribute, valueError } from '../../graph/attributes'
import { AttributeInput } from '../entity-types/AttributeInput'
import { isDerivedKey } from '../../graph/derived-attributes'
import { isEntityNode, type EntityNodeType } from '../../graph/model'
import * as ops from '../../graph/operations'
import { getTypePropertyStats } from '../../graph/queries'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useGraph, useRun } from '../state/store'

export type BatchPropertyPopoverProps = {
  nodeIds: readonly string[]
  trigger?: ReactElement
  open?: boolean
  onOpenChange?: (open: boolean) => void
  side?: 'top' | 'bottom' | 'left' | 'right'
  align?: 'start' | 'center' | 'end'
}

/** Contextual popover to batch-set a property key and value across multiple nodes. */
export const BatchPropertyPopover = memo(function BatchPropertyPopover({
  nodeIds,
  trigger,
  open: controlledOpen,
  onOpenChange,
  side = 'top',
  align = 'center',
}: BatchPropertyPopoverProps) {
  const document = useGraph((graph) => graph.document)
  const run = useRun()
  const [internalOpen, setInternalOpen] = useState(false)
  const isOpen = controlledOpen ?? internalOpen
  const setOpen = (next: boolean) => {
    setInternalOpen(next)
    onOpenChange?.(next)
  }

  const finalFocus = useReturnFocus(isOpen)
  const [propKey, setPropKey] = useState('')
  const [propValue, setPropValue] = useState('')

  const { suggestedStats, types } = useMemo(() => {
    const idSet = new Set(nodeIds)
    const types = new Set<EntityNodeType>()
    for (const node of document.nodes) {
      if (idSet.has(node.id) && isEntityNode(node)) {
        types.add(node.type)
      }
    }
    const isReserved = (key: string) =>
      [...types].some((type) => isDerivedKey(document, type, key))
    const merged = new Map<
      string,
      { key: string; sampleValues: string[]; count: number }
    >()
    for (const type of types) {
      for (const stat of getTypePropertyStats(document, type)) {
        if (isReserved(stat.key)) continue
        const existing = merged.get(stat.key)
        if (existing) {
          existing.count += stat.count
          for (const v of stat.sampleValues) {
            if (!existing.sampleValues.includes(v))
              existing.sampleValues.push(v)
          }
        } else {
          merged.set(stat.key, {
            key: stat.key,
            sampleValues: [...stat.sampleValues],
            count: stat.count,
          })
        }
      }
    }
    return {
      types,
      suggestedStats: [...merged.values()]
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
    }
  }, [document, nodeIds])
  const value = propValue.trim()
  const edit = isOpen && propKey.trim()
    ? ops.planPropertyEdits(document, nodeIds, [{ key: propKey, value }])
    : null
  const reserved = edit?.error === 'read-only'
  const fields = [...types]
    .map((type) => findAttribute(document, type, propKey))
    .filter((f) => f !== undefined)
  const field = fields[0]
  const invalid = !!edit?.error && !reserved

  const activeKeySamples = useMemo(() => {
    const trimmed = propKey.trim().toLowerCase()
    if (!trimmed) return []
    return (
      suggestedStats.find((stat) => stat.key.toLowerCase() === trimmed)
        ?.sampleValues ?? []
    )
  }, [propKey, suggestedStats])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmedKey = propKey.trim()
    if (!trimmedKey || reserved || invalid || nodeIds.length === 0) return
    run(ops.batchSetProperty(nodeIds, trimmedKey, value))
    setPropKey('')
    setPropValue('')
    setOpen(false)
  }

  const defaultTrigger = (
    <Button
      variant="ghost"
      size="small"
      onMouseDown={(event) => event.preventDefault()}
      className="h-8 border-0 px-2.5 text-xs"
    >
      Set Property
    </Button>
  )

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger ?? defaultTrigger} />
      <PopoverContent
        side={side}
        align={align}
        sideOffset={8}
        finalFocus={finalFocus}
        title="Set Property"
        className="w-72"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {suggestedStats.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {suggestedStats.map((stat) => (
                <button
                  key={stat.key}
                  type="button"
                  onClick={() => setPropKey(stat.key)}
                  className="h-6 border border-border bg-background px-1.5 text-xs text-muted transition-colors hover:border-border-strong hover:bg-hover hover:text-foreground"
                >
                  {stat.key}
                </button>
              ))}
            </div>
          )}

          <Field
            label="Property Key"
            error={reserved && 'Derived attributes are read-only.'}
          >
            <Input
              value={propKey}
              onChange={(event) => setPropKey(event.target.value)}
              placeholder="e.g. stage, tier, owner"
              autoFocus
            />
          </Field>

          <AttributeInput
            field={field}
            label="Property Value"
            value={propValue}
            onChange={setPropValue}
          />
          {invalid && !valueError(field, propValue) && (
            <span className="text-xs text-danger">
              This value cannot be applied to every selected type.
            </span>
          )}
          {(!field || field.kind === 'text' || field.kind === 'number') &&
            activeKeySamples.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {activeKeySamples.slice(0, 5).map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setPropValue(sample)}
                    className="h-6 border border-border bg-background px-1.5 text-xs text-muted transition-colors hover:border-border-strong hover:bg-hover hover:text-foreground"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            )}

          <div className="flex items-center justify-end gap-1.5 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="small"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="small"
              disabled={
                !propKey.trim() || reserved || invalid || nodeIds.length === 0
              }
            >
              <span className="tabular-nums">Apply ({nodeIds.length})</span>
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
})
