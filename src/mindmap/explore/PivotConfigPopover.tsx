import { MAX_HOPS_OPTIONS } from '../controls/options'
import { memo, useMemo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import { Field } from '../../components/ui/field'
import { Select } from '../../components/ui/select'
import { Tab, TabPanel, Tabs, TabsList } from '../../components/ui/tabs'
import type { EntityNodeType } from '../../graph/model'
import { useExploreStore } from '../state/explore'
import { useGraph } from '../state/store'
import type { PivotMatrixConfig } from '../../graph/layouts'
import {
  optionValue,
  entityOptions,
  getDotPropertyOptions,
  getEntityTypeLabel,
  getPivotPresets,
  type PivotPreset,
} from './explore-helpers'

type PivotTab = 'card-grid' | 'relation-matrix'

export type PivotConfigPopoverProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Controlled dialog for launching a Spatial Pivot Matrix (Card Grid or Relation Matrix). */
export const PivotConfigPopover = memo(function PivotConfigPopover({
  open,
  onOpenChange,
}: PivotConfigPopoverProps) {
  const document = useGraph((graph) => graph.document)
  const activeMode = useExploreStore((state) => state.activeMode)
  const createView = useExploreStore((state) => state.createView)

  const [tab, setTab] = useState<PivotTab>('card-grid')
  const [gridEntityType, setGridEntityType] = useState<EntityNodeType | null>(null)
  const [colKey, setColKey] = useState<string | null>(null)
  const [rowKey, setRowKey] = useState<string | null>(null)

  const [rowType, setRowType] = useState<EntityNodeType | null>(null)
  const [colType, setColType] = useState<EntityNodeType | null>(null)
  const [maxHops, setMaxHops] = useState<'1' | '2'>('1')
  const [wasOpen, setWasOpen] = useState(false)

  if (open && !wasOpen) {
    setWasOpen(true)
    if (activeMode?.kind === 'pivot') {
      setTab(activeMode.mode)
      if (activeMode.entityType) setGridEntityType(activeMode.entityType)
      if (activeMode.colKey) setColKey(activeMode.colKey)
      if (activeMode.rowKey) setRowKey(activeMode.rowKey)
      if (activeMode.rowType) setRowType(activeMode.rowType)
      if (activeMode.colType) setColType(activeMode.colType)
      if (activeMode.maxHops) setMaxHops(String(activeMode.maxHops) as '1' | '2')
    }
  } else if (!open && wasOpen) {
    setWasOpen(false)
  }

  const presets = useMemo(() => getPivotPresets(document), [document])

  const typeOptions = useMemo(() => entityOptions(document), [document])

  const effectiveGridType = optionValue(typeOptions, gridEntityType)
  const axisOptions = useMemo(
    () => (effectiveGridType ? getDotPropertyOptions(document, effectiveGridType) : []),
    [document, effectiveGridType],
  )

  const effectiveColKey = optionValue(axisOptions, colKey)
  const effectiveRowKey = optionValue(axisOptions, rowKey, 1)
  const effectiveRowType = optionValue(typeOptions, rowType)
  const effectiveColType = optionValue(typeOptions, colType, 1)

  const launch = (spec: PivotMatrixConfig) => {
    const label = (type: EntityNodeType) => getEntityTypeLabel(document, type)
    const name =
      spec.mode === 'card-grid'
        ? `${label(spec.entityType)}: ${spec.colKey} × ${spec.rowKey}`
        : `${label(spec.rowType)} × ${label(spec.colType)}`
    createView({ name, spec: { kind: 'matrix', ...spec } })
    onOpenChange(false)
  }
  const applyPreset = ({ id: _id, label: _label, ...spec }: PivotPreset) => launch(spec)
  const config: PivotMatrixConfig | null =
    tab === 'card-grid'
      ? effectiveGridType && effectiveColKey && effectiveRowKey
        ? { mode: tab, entityType: effectiveGridType, colKey: effectiveColKey, rowKey: effectiveRowKey }
        : null
      : effectiveRowType && effectiveColType
        ? { mode: tab, rowType: effectiveRowType, colType: effectiveColType, maxHops: maxHops === '2' ? 2 : 1 }
        : null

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
            <Button variant="primary" disabled={!config} onClick={() => config && launch(config)}>
              {tab === 'card-grid' ? 'Create Card Grid' : 'Create Relation Matrix'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {presets.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted">Quick Presets</span>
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

          <Tabs value={tab} onValueChange={(next) => setTab(next as PivotTab)}>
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
