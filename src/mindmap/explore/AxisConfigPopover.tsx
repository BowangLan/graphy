import { memo, useMemo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import { Field } from '../../components/ui/field'
import { Select, type SelectOption } from '../../components/ui/select'
import { isEntityNode, type EntityNodeType } from '../../graph/model'
import {
  getEntityProperty,
  getTypePropertyStats,
  sortAxisLabels,
} from '../../graph/queries'
import { useExploreStore } from '../state/explore'
import { useEntityTypes, useGraph } from '../state/store'
import { getDefaultAxisSelection, getEntityTypeLabel } from './explore-helpers'

type AxisModeChoice = 'kanban' | 'timeline'

const AXIS_MODE_OPTIONS: readonly { value: AxisModeChoice; label: string }[] = [
  { value: 'kanban', label: 'Kanban Lanes' },
  { value: 'timeline', label: 'Timeline' },
]

export type AxisConfigPopoverProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTimeline?: boolean
  onApply?: (config: {
    entityType: EntityNodeType
    propertyKey: string
    isTimeline: boolean
  }) => void
}

/** Controlled dialog for configuring Elastic Axis-Morph (Kanban lanes or Timeline). */
export const AxisConfigPopover = memo(function AxisConfigPopover({
  open,
  onOpenChange,
  initialTimeline = false,
  onApply,
}: AxisConfigPopoverProps) {
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()
  const createView = useExploreStore((state) => state.createView)

  const [modeChoice, setModeChoice] = useState<AxisModeChoice>(
    initialTimeline ? 'timeline' : 'kanban',
  )
  const [chosenType, setChosenType] = useState<EntityNodeType | null>(null)
  const [chosenKey, setChosenKey] = useState<string | null>(null)
  const [prevOpenKey, setPrevOpenKey] = useState<string>('')

  const openKey = `${open}:${initialTimeline}`
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey)
    if (open) {
      const nextMode: AxisModeChoice = initialTimeline ? 'timeline' : 'kanban'
      setModeChoice(nextMode)
      const defaults = getDefaultAxisSelection(document, initialTimeline)
      setChosenType(defaults?.entityType ?? null)
      setChosenKey(defaults?.propertyKey ?? null)
    }
  }

  const isTimeline = modeChoice === 'timeline'

  const typeOptions = useMemo<SelectOption<EntityNodeType>[]>(() => {
    const counts = new Map<EntityNodeType, number>()
    for (const node of document.nodes) {
      if (isEntityNode(node)) {
        counts.set(node.type, (counts.get(node.type) ?? 0) + 1)
      }
    }
    return entityTypes.map((entity) => ({
      value: entity.type,
      label: `${entity.label} (${counts.get(entity.type) ?? 0})`,
    }))
  }, [document.nodes, entityTypes])

  const effectiveType: EntityNodeType | null =
    chosenType && entityTypes.some((e) => e.type === chosenType)
      ? chosenType
      : (entityTypes[0]?.type ?? null)

  const propertyStats = useMemo(() => {
    if (!effectiveType) return []
    const stats = getTypePropertyStats(document, effectiveType)
    if (!isTimeline) return stats
    return [...stats].sort((a, b) => {
      const aYear = /year|date|quarter|month|released/i.test(a.key) ? 0 : 1
      const bYear = /year|date|quarter|month|released/i.test(b.key) ? 0 : 1
      if (aYear !== bYear) return aYear - bYear
      if (a.isNumeric !== b.isNumeric) return a.isNumeric ? -1 : 1
      return b.coverage - a.coverage
    })
  }, [document, effectiveType, isTimeline])

  const propertyOptions = useMemo<SelectOption<string>[]>(
    () =>
      propertyStats.map((stat) => ({
        value: stat.key,
        label: `${stat.key} · ${stat.distinctValues.length} values`,
      })),
    [propertyStats],
  )

  const effectiveKey =
    chosenKey && propertyStats.some((stat) => stat.key === chosenKey)
      ? chosenKey
      : (propertyStats[0]?.key ?? '')

  const previewLanes = useMemo(() => {
    if (!effectiveType || !effectiveKey) return []
    const values = new Set<string>()
    for (const node of document.nodes) {
      if (isEntityNode(node) && node.type === effectiveType) {
        values.add(getEntityProperty(node, effectiveKey)?.trim() || 'Unset')
      }
    }
    return sortAxisLabels([...values], effectiveKey)
  }, [document.nodes, effectiveType, effectiveKey])

  const handleModeChange = (next: AxisModeChoice) => {
    setModeChoice(next)
    const defaults = getDefaultAxisSelection(document, next === 'timeline')
    if (defaults) {
      setChosenType(defaults.entityType)
      setChosenKey(defaults.propertyKey)
    }
  }

  const handleTypeChange = (nextType: EntityNodeType) => {
    setChosenType(nextType)
    const stats = getTypePropertyStats(document, nextType)
    if (isTimeline) {
      const preferred =
        stats.find((s) => /year|date|quarter|month/i.test(s.key)) ??
        stats.find((s) => s.isNumeric) ??
        stats[0]
      setChosenKey(preferred?.key ?? null)
    } else {
      const preferred =
        stats.find((s) => /^(stage|tier|status|segment|category)$/i.test(s.key)) ??
        stats[0]
      setChosenKey(preferred?.key ?? null)
    }
  }

  const canApply = Boolean(effectiveType && effectiveKey)

  const handleApply = () => {
    if (!effectiveType || !effectiveKey) return
    const typeLabel =
      entityTypes.find((entry) => entry.type === effectiveType)?.label ??
      getEntityTypeLabel(document, effectiveType)
    createView({
      name: isTimeline
        ? `${typeLabel} Timeline`
        : `${typeLabel} · ${effectiveKey}`,
      pinned: true,
      spec: isTimeline
        ? {
            kind: 'timeline',
            entityType: effectiveType,
            propertyKey: effectiveKey,
          }
        : {
            kind: 'board',
            entityType: effectiveType,
            propertyKey: effectiveKey,
          },
    })
    onApply?.({
      entityType: effectiveType,
      propertyKey: effectiveKey,
      isTimeline,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dimmed={false}
        title={isTimeline ? 'New Timeline View' : 'New Board View'}
        description="Morph entities into ordered vertical lanes along a shared property axis."
        className="max-w-sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!canApply}
              onClick={handleApply}
            >
              {isTimeline ? 'Create Timeline View' : 'Create Board View'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <ChoiceGroup
            label="Axis Mode"
            options={AXIS_MODE_OPTIONS}
            value={modeChoice}
            onValueChange={handleModeChange}
            className="grid grid-cols-2 gap-1.5"
          />

          <Field label="Entity Type">
            <Select
              options={typeOptions}
              value={effectiveType}
              onValueChange={handleTypeChange}
              placeholder="Choose Entity Type…"
            />
          </Field>

          <Field
            label="Property Key"
            description={
              propertyOptions.length === 0
                ? 'No properties recorded for this entity type.'
                : undefined
            }
          >
            <Select
              options={propertyOptions}
              value={effectiveKey || null}
              onValueChange={setChosenKey}
              disabled={propertyOptions.length === 0}
              placeholder="Choose Property…"
            />
          </Field>

          {previewLanes.length > 0 && (
            <div className="flex flex-col gap-1.5 border border-border bg-background p-2.5">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Preview Lanes</span>
                <span className="tabular-nums">{previewLanes.length}</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {previewLanes.slice(0, 8).map((lane) => (
                  <span
                    key={lane}
                    className="border border-border bg-surface px-1.5 py-0.5 text-xs text-foreground"
                  >
                    {lane}
                  </span>
                ))}
                {previewLanes.length > 8 && (
                  <span className="px-1 py-0.5 text-xs text-muted tabular-nums">
                    +{previewLanes.length - 8} more
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
})
