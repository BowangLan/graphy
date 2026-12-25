import { memo, useMemo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import { Field } from '../../components/ui/field'
import { Select, type SelectOption } from '../../components/ui/select'
import { Tab, TabPanel, Tabs, TabsList } from '../../components/ui/tabs'
import { isEntityNode, type EntityNodeType } from '../../graph/model'
import { useExploreStore } from '../state/explore'
import { useEntityTypes, useGraph } from '../state/store'
import {
  getDotPropertyOptions,
  getEntityTypeLabel,
  getPivotPresets,
  type PivotPreset,
} from './explore-helpers'

type PivotTab = 'card-grid' | 'relation-matrix'

const MAX_HOPS_OPTIONS: readonly { value: '1' | '2'; label: string }[] = [
  { value: '1', label: '1 Hop' },
  { value: '2', label: '2 Hops' },
]

export type PivotConfigPopoverProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: PivotTab
}

/** Controlled dialog for launching a Spatial Pivot Matrix (Card Grid or Relation Matrix). */
export const PivotConfigPopover = memo(function PivotConfigPopover({
  open,
  onOpenChange,
  initialTab,
}: PivotConfigPopoverProps) {
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()
  const activeMode = useExploreStore((state) => state.activeMode)
  const createView = useExploreStore((state) => state.createView)

  const [tab, setTab] = useState<PivotTab>(initialTab ?? 'card-grid')
  const [gridEntityType, setGridEntityType] = useState<EntityNodeType | null>(
    null,
  )
  const [colKey, setColKey] = useState<string | null>(null)
  const [rowKey, setRowKey] = useState<string | null>(null)

  const [rowType, setRowType] = useState<EntityNodeType | null>(null)
  const [colType, setColType] = useState<EntityNodeType | null>(null)
  const [maxHops, setMaxHops] = useState<'1' | '2'>('1')
  const [wasOpen, setWasOpen] = useState(false)

  if (open && !wasOpen) {
    setWasOpen(true)
    if (activeMode?.kind === 'pivot') {
      setTab(initialTab ?? activeMode.mode)
      if (activeMode.entityType) setGridEntityType(activeMode.entityType)
      if (activeMode.colKey) setColKey(activeMode.colKey)
      if (activeMode.rowKey) setRowKey(activeMode.rowKey)
      if (activeMode.rowType) setRowType(activeMode.rowType)
      if (activeMode.colType) setColType(activeMode.colType)
      if (activeMode.maxHops) setMaxHops(String(activeMode.maxHops) as '1' | '2')
    } else if (initialTab) {
      setTab(initialTab)
    }
  } else if (!open && wasOpen) {
    setWasOpen(false)
  }

  const presets = useMemo(() => getPivotPresets(document), [document])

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

  const effectiveGridType: EntityNodeType | null =
    gridEntityType && entityTypes.some((e) => e.type === gridEntityType)
      ? gridEntityType
      : (entityTypes[0]?.type ?? null)

  const axisOptions = useMemo(
    () =>
      effectiveGridType ? getDotPropertyOptions(document, effectiveGridType) : [],
    [document, effectiveGridType],
  )

  const effectiveColKey =
    colKey && axisOptions.some((opt) => opt.value === colKey)
      ? colKey
      : (axisOptions[0]?.value ?? '')

  const effectiveRowKey =
    rowKey && axisOptions.some((opt) => opt.value === rowKey)
      ? rowKey
      : (axisOptions[1]?.value ?? axisOptions[0]?.value ?? '')

  const effectiveRowType: EntityNodeType | null =
    rowType && entityTypes.some((e) => e.type === rowType)
      ? rowType
      : (entityTypes[0]?.type ?? null)

  const effectiveColType: EntityNodeType | null =
    colType && entityTypes.some((e) => e.type === colType)
      ? colType
      : (entityTypes[1]?.type ?? entityTypes[0]?.type ?? null)

  const resolveTypeLabel = (type: EntityNodeType) =>
    entityTypes.find((entry) => entry.type === type)?.label ??
    getEntityTypeLabel(document, type)

  const applyPreset = (preset: PivotPreset) => {
    if (preset.mode === 'card-grid') {
      const typeLabel = resolveTypeLabel(preset.entityType)
      createView({
        name: `${typeLabel}: ${preset.colKey} × ${preset.rowKey}`,
        pinned: true,
        spec: {
          kind: 'matrix',
          mode: 'card-grid',
          entityType: preset.entityType,
          colKey: preset.colKey,
          rowKey: preset.rowKey,
        },
      })
    } else {
      const rowLabel = resolveTypeLabel(preset.rowType)
      const colLabel = resolveTypeLabel(preset.colType)
      createView({
        name: `${rowLabel} × ${colLabel}`,
        pinned: true,
        spec: {
          kind: 'matrix',
          mode: 'relation-matrix',
          rowType: preset.rowType,
          colType: preset.colType,
          maxHops: preset.maxHops,
        },
      })
    }
    onOpenChange(false)
  }

  const canLaunchGrid = Boolean(
    effectiveGridType && effectiveColKey && effectiveRowKey,
  )
  const canLaunchMatrix = Boolean(effectiveRowType && effectiveColType)

  const handleLaunch = () => {
    if (tab === 'card-grid') {
      if (!effectiveGridType || !effectiveColKey || !effectiveRowKey) return
      const typeLabel = resolveTypeLabel(effectiveGridType)
      createView({
        name: `${typeLabel}: ${effectiveColKey} × ${effectiveRowKey}`,
        pinned: true,
        spec: {
          kind: 'matrix',
          mode: 'card-grid',
          entityType: effectiveGridType,
          colKey: effectiveColKey,
          rowKey: effectiveRowKey,
        },
      })
    } else {
      if (!effectiveRowType || !effectiveColType) return
      const rowLabel = resolveTypeLabel(effectiveRowType)
      const colLabel = resolveTypeLabel(effectiveColType)
      createView({
        name: `${rowLabel} × ${colLabel}`,
        pinned: true,
        spec: {
          kind: 'matrix',
          mode: 'relation-matrix',
          rowType: effectiveRowType,
          colType: effectiveColType,
          maxHops: maxHops === '2' ? 2 : 1,
        },
      })
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dimmed={false}
        title="New Matrix View"
        description="Pivot cards across two axes or inspect direct and 2-hop relations in a matrix."
        className="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={tab === 'card-grid' ? !canLaunchGrid : !canLaunchMatrix}
              onClick={handleLaunch}
            >
              {tab === 'card-grid'
                ? 'Create Card Grid'
                : 'Create Relation Matrix'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {presets.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted">
                Quick Presets
              </span>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="h-7 border border-border bg-background px-2 text-xs text-muted transition-colors hover:border-border-strong hover:bg-hover hover:text-foreground"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Tabs
            value={tab}
            onValueChange={(next) => setTab(next as PivotTab)}
          >
            <TabsList>
              <Tab value="card-grid">Card Grid</Tab>
              <Tab value="relation-matrix">Relation Matrix</Tab>
            </TabsList>

            <TabPanel value="card-grid" className="flex flex-col gap-3">
              <Field label="Entity Type">
                <Select
                  options={typeOptions}
                  value={effectiveGridType}
                  onValueChange={(next) => {
                    setGridEntityType(next)
                    setColKey(null)
                    setRowKey(null)
                  }}
                  placeholder="Choose Entity Type…"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Columns">
                  <Select
                    options={axisOptions}
                    value={effectiveColKey || null}
                    onValueChange={setColKey}
                    disabled={axisOptions.length === 0}
                    placeholder="Column Key…"
                  />
                </Field>
                <Field label="Rows">
                  <Select
                    options={axisOptions}
                    value={effectiveRowKey || null}
                    onValueChange={setRowKey}
                    disabled={axisOptions.length === 0}
                    placeholder="Row Key…"
                  />
                </Field>
              </div>
            </TabPanel>

            <TabPanel value="relation-matrix" className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Row Entity Type">
                  <Select
                    options={typeOptions}
                    value={effectiveRowType}
                    onValueChange={setRowType}
                    placeholder="Row Type…"
                  />
                </Field>
                <Field label="Column Entity Type">
                  <Select
                    options={typeOptions}
                    value={effectiveColType}
                    onValueChange={setColType}
                    placeholder="Column Type…"
                  />
                </Field>
              </div>
              <ChoiceGroup
                label="Traversal Depth"
                options={MAX_HOPS_OPTIONS}
                value={maxHops}
                onValueChange={setMaxHops}
                className="grid grid-cols-2 gap-1.5"
              />
            </TabPanel>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  )
})
