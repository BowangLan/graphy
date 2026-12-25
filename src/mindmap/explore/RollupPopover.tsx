import { memo, useMemo, useState, type ReactElement } from 'react'
import { Button } from '../../components/ui/button'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { Field } from '../../components/ui/field'
import { CloseIcon, PlusIcon } from '../../components/ui/icons'
import { Input } from '../../components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import { Select, type SelectOption } from '../../components/ui/select'
import { Separator } from '../../components/ui/separator'
import type { EntityNodeType } from '../../graph/model'
import {
  getTypePropertyStats,
  suggestRollupPaths,
  type RollupAggregation,
} from '../../graph/queries'
import { useReturnFocus } from '../hooks/use-return-focus'
import type { ExploreRollupHop, ExploreRollupSpec } from '../state/explore'
import { useEntityTypes, useGraph } from '../state/store'
import { getEntityTypeLabel } from './explore-helpers'

const DIRECTION_OPTIONS: readonly {
  value: ExploreRollupHop['direction']
  label: string
}[] = [
  { value: 'in', label: 'In' },
  { value: 'any', label: 'Any' },
  { value: 'out', label: 'Out' },
]

const AGG_OPTIONS: readonly { value: RollupAggregation; label: string }[] = [
  { value: 'count', label: 'Count' },
  { value: 'sum', label: 'Sum' },
  { value: 'avg', label: 'Avg' },
  { value: 'min', label: 'Min' },
  { value: 'max', label: 'Max' },
]

export type RollupPopoverProps = {
  entityType: EntityNodeType
  rollups: readonly ExploreRollupSpec[]
  onAddRollup: (spec: ExploreRollupSpec) => void
  onRemoveRollup: (id: string) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
  anchorPoint?: { x: number; y: number } | null
  trigger?: ReactElement
}

/** Controlled popover for adding/removing 1–3 hop graph rollup columns on an entity type. */
export const RollupPopover = memo(function RollupPopover({
  entityType,
  rollups,
  onAddRollup,
  onRemoveRollup,
  open: controlledOpen,
  onOpenChange,
  anchorPoint,
  trigger,
}: RollupPopoverProps) {
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()
  const [internalOpen, setInternalOpen] = useState(false)
  const isOpen = controlledOpen ?? internalOpen
  const setOpen = (next: boolean) => {
    setInternalOpen(next)
    onOpenChange?.(next)
  }
  const finalFocus = useReturnFocus(isOpen)

  const defaultTargetType =
    entityTypes.find((entry) => entry.type !== entityType)?.type ??
    entityTypes[0]?.type

  const [hops, setHops] = useState<ExploreRollupHop[]>([
    { direction: 'any', targetType: defaultTargetType },
  ])
  const [aggregation, setAggregation] = useState<RollupAggregation>('count')
  const [propertyKey, setPropertyKey] = useState<string>('')
  const [customLabel, setCustomLabel] = useState<string>('')

  const activeIds = useMemo(
    () => new Set(rollups.map((spec) => spec.id)),
    [rollups],
  )

  const suggestions = useMemo(
    () =>
      suggestRollupPaths(document, entityType).filter(
        (spec) => !activeIds.has(spec.id),
      ),
    [document, entityType, activeIds],
  )

  const typeOptions = useMemo<SelectOption<EntityNodeType>[]>(
    () =>
      entityTypes.map((entity) => ({
        value: entity.type,
        label: entity.label,
      })),
    [entityTypes],
  )

  const lastHopTarget = hops[hops.length - 1]?.targetType
  const targetPropertyOptions = useMemo<SelectOption<string>[]>(() => {
    if (!lastHopTarget) return []
    return getTypePropertyStats(document, lastHopTarget)
      .filter((stat) => stat.isNumeric)
      .map((stat) => ({ value: stat.key, label: stat.key }))
  }, [document, lastHopTarget])

  const effectivePropKey =
    propertyKey && targetPropertyOptions.some((opt) => opt.value === propertyKey)
      ? propertyKey
      : (targetPropertyOptions[0]?.value ?? '')

  const updateHop = (index: number, patch: Partial<ExploreRollupHop>) => {
    setHops((prev) =>
      prev.map((hop, i) => (i === index ? { ...hop, ...patch } : hop)),
    )
  }

  const addHop = () => {
    if (hops.length >= 3) return
    setHops((prev) => [
      ...prev,
      { direction: 'any', targetType: defaultTargetType },
    ])
  }

  const removeHop = (index: number) => {
    if (hops.length <= 1) return
    setHops((prev) => prev.filter((_, i) => i !== index))
  }

  const handleAddCustom = () => {
    const cleanHops: ExploreRollupHop[] = hops.map((hop) => ({
      direction: hop.direction,
      ...(hop.verb?.trim() ? { verb: hop.verb.trim() } : {}),
      ...(hop.targetType ? { targetType: hop.targetType } : {}),
    }))
    const targetLabel = lastHopTarget
      ? getEntityTypeLabel(document, lastHopTarget)
      : 'Nodes'
    const autoLabel =
      aggregation === 'count'
        ? `${targetLabel} Count`
        : `${aggregation.toUpperCase()} ${targetLabel} ${effectivePropKey}`
    const label = customLabel.trim() || autoLabel

    const spec: ExploreRollupSpec = {
      id: `custom-rollup:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`,
      label,
      hops: cleanHops,
      ...(aggregation !== 'count' && effectivePropKey
        ? { propertyKey: effectivePropKey }
        : {}),
      aggregation,
    }
    onAddRollup(spec)
    setCustomLabel('')
  }

  const formatHopChain = (specHops: readonly ExploreRollupHop[]) =>
    specHops
      .map((hop) => {
        const arrow =
          hop.direction === 'out' ? '→' : hop.direction === 'in' ? '←' : '↔'
        const verbPart = hop.verb ? `${hop.verb} ` : ''
        const typePart = hop.targetType
          ? getEntityTypeLabel(document, hop.targetType)
          : 'Any'
        return `${arrow} ${verbPart}${typePart}`
      })
      .join(' ')

  const canAddCustom =
    hops.length > 0 && (aggregation === 'count' || Boolean(effectivePropKey))

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      {trigger ? (
        <PopoverTrigger render={trigger} />
      ) : anchorPoint ? (
        <PopoverTrigger
          render={<span aria-hidden="true" />}
          className="pointer-events-none fixed size-0"
          style={{ left: anchorPoint.x, top: anchorPoint.y }}
        />
      ) : (
        <PopoverTrigger
          render={
            <Button variant="ghost" size="small" className="text-xs">
              <PlusIcon width={12} height={12} />
              Add Graph Rollup
            </Button>
          }
        />
      )}

      <PopoverContent
        side="bottom"
        align="end"
        sideOffset={6}
        finalFocus={finalFocus}
        title="Graph Rollups"
        className="w-80 gap-2.5"
      >
        {rollups.length > 0 && (
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">
              Active Rollups
            </span>
            {rollups.map((spec) => (
              <div
                key={spec.id}
                className="flex items-center justify-between gap-2 border border-border bg-background px-2 py-1"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm text-foreground">
                    {spec.label}
                  </div>
                  <div className="truncate text-xs text-muted">
                    {formatHopChain(spec.hops)}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${spec.label}`}
                  onClick={() => onRemoveRollup(spec.id)}
                  className="size-6 shrink-0"
                >
                  <CloseIcon width={12} height={12} />
                </Button>
              </div>
            ))}
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">
              Suggested Paths
            </span>
            <div className="flex max-h-36 flex-col gap-1 overflow-y-auto">
              {suggestions.slice(0, 6).map((spec) => (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => onAddRollup(spec)}
                  className="flex items-center justify-between gap-2 border border-border bg-background px-2 py-1.5 text-left transition-colors hover:border-border-strong hover:bg-hover"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm text-foreground">
                      {spec.label}
                    </div>
                    <div className="truncate text-xs text-muted">
                      {formatHopChain(spec.hops)}
                    </div>
                  </div>
                  <PlusIcon width={12} height={12} className="shrink-0 text-muted" />
                </button>
              ))}
            </div>
          </div>
        )}

        <Separator />

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">
              Custom Path (1–3 Hops)
            </span>
            {hops.length < 3 && (
              <Button
                type="button"
                variant="ghost"
                size="small"
                onClick={addHop}
                className="h-6 px-1.5 text-xs"
              >
                <PlusIcon width={11} height={11} />
                Add Hop
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            {hops.map((hop, index) => (
              <div
                key={index}
                className="flex flex-col gap-1 border border-border bg-background p-1.5"
              >
                <div className="flex items-center gap-1">
                  <Select
                    aria-label={`Hop ${index + 1} Direction`}
                    options={DIRECTION_OPTIONS}
                    value={hop.direction}
                    onValueChange={(direction) => updateHop(index, { direction })}
                    className="h-7 w-20 px-1.5 text-xs"
                  />
                  <Select
                    aria-label={`Hop ${index + 1} Target Type`}
                    options={typeOptions}
                    value={hop.targetType ?? null}
                    onValueChange={(targetType) =>
                      updateHop(index, { targetType })
                    }
                    placeholder="Target Type…"
                    className="h-7 flex-1 px-1.5 text-xs"
                  />
                  {hops.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove Hop ${index + 1}`}
                      onClick={() => removeHop(index)}
                      className="size-7 shrink-0"
                    >
                      <CloseIcon width={11} height={11} />
                    </Button>
                  )}
                </div>
                <Input
                  aria-label={`Hop ${index + 1} Verb Filter`}
                  value={hop.verb ?? ''}
                  onChange={(event) =>
                    updateHop(index, { verb: event.target.value })
                  }
                  placeholder="Optional Verb (e.g. OWNS)"
                  className="h-7 px-2 text-xs"
                />
              </div>
            ))}
          </div>

          <ChoiceGroup
            label="Aggregation"
            options={AGG_OPTIONS}
            value={aggregation}
            onValueChange={setAggregation}
            className="grid grid-cols-5 gap-1"
            optionClassName="text-xs"
          />

          {aggregation !== 'count' && (
            <Field label="Numeric Property">
              <Select
                options={targetPropertyOptions}
                value={effectivePropKey || null}
                onValueChange={setPropertyKey}
                disabled={targetPropertyOptions.length === 0}
                placeholder="No numeric properties"
                className="h-7 text-xs"
              />
            </Field>
          )}

          <Field label="Column Label">
            <Input
              value={customLabel}
              onChange={(event) => setCustomLabel(event.target.value)}
              placeholder="Auto-generated if blank"
              className="h-7 text-xs"
            />
          </Field>

          <Button
            type="button"
            variant="primary"
            size="small"
            disabled={!canAddCustom}
            onClick={handleAddCustom}
            className="w-full"
          >
            Add Graph Rollup
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
})
