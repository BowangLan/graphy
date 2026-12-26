import { memo, useMemo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { Field } from '../../components/ui/field'
import { Kbd } from '../../components/ui/kbd'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import { Select, type SelectOption } from '../../components/ui/select'
import { Separator } from '../../components/ui/separator'
import { Switch } from '../../components/ui/switch'
import { isEntityNode, type EntityNodeType } from '../../graph/model'
import { getTypePropertyStats } from '../../graph/queries'
import {
  CURTAIN_OPTIONS,
  getDotPropertyOptions,
  getEntityTypeLabel,
} from '../explore/explore-helpers'
import { graphColumnSummary } from '../entity-types/graph-column-summary'
import { GraphColumnControls } from '../entity-types/GraphColumnControls'
import { useReturnFocus } from '../hooks/use-return-focus'
import {
  getActiveView,
  GRAPH_VIEW_ID,
  resolveCurtainMode,
  resolveGraphLayout,
  useExploreStore,
  type CurtainMode,
  type EdgeLabelMode,
  type GraphLayout,
  type RadarMode,
} from '../state/explore'
import { useSettings, type Settings } from '../state/settings'
import { useEntityTypes, useGraph } from '../state/store'
import {
  changeSheetEntityType,
  convertMatrixMode,
  convertViewSpec,
  createCardGrid,
  NAME_SORT_KEY,
  pickDefaultAxisProperty,
  VIEW_KIND_LABELS,
  VIEW_KINDS,
  type MatrixViewConfig,
} from './view-kinds'
import { ViewKindIcon } from './ViewKindIcon'

const NONE_OPTION = '__none__'

const BORDERED_OPTION = 'border-border data-checked:border-foreground'

const CURTAIN_CHOICES: readonly { value: CurtainMode; label: string }[] =
  CURTAIN_OPTIONS.map(({ value, label }) => ({ value, label }))

const EDGE_LABEL_OPTIONS: readonly { value: EdgeLabelMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'always', label: 'Always' },
  { value: 'off', label: 'Off' },
]

const GRAPH_LAYOUT_OPTIONS: readonly { value: GraphLayout; label: string }[] = [
  { value: 'freeform', label: 'Freeform' },
  { value: 'columns', label: 'Columns' },
  { value: 'cloud', label: 'Cloud' },
]

const MATRIX_MODE_OPTIONS: readonly {
  value: MatrixViewConfig['mode']
  label: string
}[] = [
  { value: 'card-grid', label: 'Card Grid' },
  { value: 'relation-matrix', label: 'Relation Matrix' },
]

const SORT_DIR_OPTIONS: readonly { value: 'asc' | 'desc'; label: string }[] = [
  { value: 'asc', label: 'Asc' },
  { value: 'desc', label: 'Desc' },
]

const MAX_HOPS_OPTIONS: readonly { value: '1' | '2'; label: string }[] = [
  { value: '1', label: '1 Hop' },
  { value: '2', label: '2 Hops' },
]

const EDGE_SHAPE_OPTIONS: readonly {
  value: Settings['edgeType']
  label: string
}[] = [
  { value: 'curve', label: 'Curved' },
  { value: 'organic', label: 'Organic' },
  { value: 'arc', label: 'Arc' },
  { value: 'straight', label: 'Straight' },
  { value: 'smooth-step', label: 'Smooth Step' },
  { value: 'elbow', label: 'Elbow' },
]

const GRID_OPTIONS: readonly { value: Settings['grid']; label: string }[] = [
  { value: 'dots', label: 'Dots' },
  { value: 'lines', label: 'Lines' },
  { value: 'none', label: 'None' },
]

const RADAR_OPTIONS: readonly { value: RadarMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
]

/** Complete presentation editor for the active view plus global canvas defaults. */
export const DisplayPopover = memo(function DisplayPopover() {
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()

  const views = useExploreStore((state) => state.views)
  const activeViewId = useExploreStore((state) => state.activeViewId)
  const toggleHiddenType = useExploreStore((state) => state.toggleHiddenType)
  const curtainMode = useExploreStore((state) => state.curtainMode)
  const setCurtainMode = useExploreStore((state) => state.setCurtainMode)
  const edgeLabelMode = useExploreStore((state) => state.edgeLabelMode)
  const setEdgeLabelMode = useExploreStore((state) => state.setEdgeLabelMode)
  const semanticEdgeStyles = useExploreStore(
    (state) => state.semanticEdgeStyles,
  )
  const setSemanticEdgeStyles = useExploreStore(
    (state) => state.setSemanticEdgeStyles,
  )
  const radarMode = useExploreStore((state) => state.radarMode)
  const setRadarMode = useExploreStore((state) => state.setRadarMode)
  const updateActiveViewSpec = useExploreStore(
    (state) => state.updateActiveViewSpec,
  )

  const setArrangePreview = useExploreStore((state) => state.setArrangePreview)

  const grid = useSettings((settings) => settings.grid)
  const edgeType = useSettings((settings) => settings.edgeType)

  const [isOpen, setIsOpen] = useState(false)
  const finalFocus = useReturnFocus(isOpen)

  const activeView = useMemo(
    () => getActiveView({ views, activeViewId }),
    [views, activeViewId],
  )
  const spec = activeView.spec
  const showEdgeControls = spec.kind !== 'matrix'

  const resolvedAuto = resolveCurtainMode('auto', document.edges.length)
  const activeCurtainOption = CURTAIN_OPTIONS.find(
    (opt) => opt.value === curtainMode,
  )
  const curtainLabel = activeCurtainOption?.label ?? curtainMode

  const entityTypeOptions = useMemo<SelectOption<EntityNodeType>[]>(() => {
    const counts = new Map<EntityNodeType, number>()
    const extraTypes: EntityNodeType[] = []
    for (const node of document.nodes) {
      if (isEntityNode(node)) {
        counts.set(node.type, (counts.get(node.type) ?? 0) + 1)
        if (
          !entityTypes.some((entry) => entry.type === node.type) &&
          !extraTypes.includes(node.type)
        ) {
          extraTypes.push(node.type)
        }
      }
    }

    const base = entityTypes.map((entity) => ({
      value: entity.type,
      label: `${entity.label} (${counts.get(entity.type) ?? 0})`,
    }))
    for (const extra of extraTypes) {
      base.push({
        value: extra,
        label: `${getEntityTypeLabel(document, extra)} (${counts.get(extra) ?? 0})`,
      })
    }
    return base
  }, [document, entityTypes])

  // Sheet view options
  const sheetStats = useMemo(
    () =>
      spec.kind === 'sheet'
        ? getTypePropertyStats(document, spec.config.entityType)
        : [],
    [document, spec],
  )

  const sheetSortOptions = useMemo<SelectOption<string>[]>(() => {
    if (spec.kind !== 'sheet') return []
    const options: SelectOption<string>[] = [
      { value: NONE_OPTION, label: 'None' },
      { value: NAME_SORT_KEY, label: 'Name' },
    ]
    const seen = new Set<string>([NONE_OPTION, NAME_SORT_KEY])
    for (const stat of sheetStats) {
      if (seen.has(stat.key)) continue
      seen.add(stat.key)
      options.push({ value: stat.key, label: stat.key })
    }
    for (const rollup of spec.config.rollups) {
      if (seen.has(rollup.id)) continue
      seen.add(rollup.id)
      options.push({ value: rollup.id, label: rollup.label })
    }
    return options
  }, [sheetStats, spec])

  const sheetGroupOptions = useMemo<SelectOption<string>[]>(() => {
    if (spec.kind !== 'sheet') return []
    const categorical = sheetStats.filter(
      (stat) =>
        !stat.isCurrency &&
        stat.distinctValues.length >= 2 &&
        stat.distinctValues.length <= 12,
    )
    const fallback =
      categorical.length > 0
        ? categorical
        : sheetStats.filter((stat) => !stat.isCurrency)
    const options: SelectOption<string>[] = [
      { value: NONE_OPTION, label: 'None' },
    ]
    const seen = new Set<string>([NONE_OPTION])
    for (const stat of fallback) {
      if (seen.has(stat.key)) continue
      seen.add(stat.key)
      options.push({ value: stat.key, label: stat.key })
    }
    if (spec.config.groupBy && !seen.has(spec.config.groupBy)) {
      options.push({
        value: spec.config.groupBy,
        label: spec.config.groupBy,
      })
    }
    return options
  }, [sheetStats, spec])

  // Board / Timeline axis property options
  const axisPropertyOptions = useMemo<SelectOption<string>[]>(() => {
    if (spec.kind !== 'board' && spec.kind !== 'timeline') return []
    const stats = getTypePropertyStats(document, spec.entityType)
    const ordered =
      spec.kind === 'timeline'
        ? [...stats].sort((a, b) => {
            const aDate = /year|date|quarter|month|released/i.test(a.key)
              ? 0
              : 1
            const bDate = /year|date|quarter|month|released/i.test(b.key)
              ? 0
              : 1
            if (aDate !== bDate) return aDate - bDate
            if (a.isNumeric !== b.isNumeric) return a.isNumeric ? -1 : 1
            return b.coverage - a.coverage
          })
        : stats
    const options = ordered.map((stat) => ({
      value: stat.key,
      label: `${stat.key} · ${stat.distinctValues.length}`,
    }))
    // A property that was renamed or removed still shows what the view uses.
    if (spec.propertyKey && !stats.some(({ key }) => key === spec.propertyKey)) {
      options.push({ value: spec.propertyKey, label: spec.propertyKey })
    }
    return options
  }, [document, spec])

  // Matrix card-grid property options
  const matrixGridEntityType: EntityNodeType | null =
    spec.kind === 'matrix' && spec.mode === 'card-grid'
      ? (spec.entityType ?? entityTypeOptions[0]?.value ?? null)
      : null

  const matrixDotOptions = useMemo<SelectOption<string>[]>(() => {
    if (!matrixGridEntityType) return []
    return getDotPropertyOptions(document, matrixGridEntityType)
  }, [document, matrixGridEntityType])

  const curtainHint =
    curtainMode === 'auto'
      ? `Auto · ${resolvedAuto === 'quiet' ? 'Quiet' : 'All'}`
      : (activeCurtainOption?.hint ?? '')

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            onMouseDown={(event) => event.preventDefault()}
            className="h-8 border-border bg-surface px-2.5 text-sm"
          />
        }
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M2 4h5M10 4h4M2 8h2M7 8h7M2 12h8M13 12h1" />
          <rect x="7" y="2.5" width="3" height="3" />
          <rect x="4" y="6.5" width="3" height="3" />
          <rect x="10" y="10.5" width="3" height="3" />
        </svg>
        <span>Display</span>
        {showEdgeControls && curtainMode !== 'auto' && (
          <span className="text-xs text-muted">· {curtainLabel}</span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        finalFocus={finalFocus}
        className="max-h-[80vh] w-80 gap-3 overflow-y-auto"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium tracking-wide text-muted uppercase">
              This View
            </span>
            <span className="flex items-center gap-1.5 border border-border px-1.5 py-0.5 text-xs">
              <ViewKindIcon kind={spec.kind} size={12} />
              {VIEW_KIND_LABELS[spec.kind]}
            </span>
          </div>

          {activeView.id !== GRAPH_VIEW_ID && (
            <ChoiceGroup
              label="View Kind"
              options={VIEW_KINDS.map(({ value, label }) => ({
                value,
                label,
                disabled: value !== 'graph' && entityTypes.length === 0,
                content: (
                  <span className="flex flex-col items-center gap-1">
                    <ViewKindIcon kind={value} />
                    <span className="text-xs">{label}</span>
                  </span>
                ),
              }))}
              value={spec.kind}
              onValueChange={(kind) =>
                updateActiveViewSpec((prev) =>
                  convertViewSpec(prev, kind, document),
                )
              }
              className="grid grid-cols-5 gap-1"
              optionClassName={`${BORDERED_OPTION} h-11`}
            />
          )}

          {spec.kind === 'graph' && (
            <ChoiceGroup
              label="Layout"
              options={GRAPH_LAYOUT_OPTIONS.map((option) => ({
                ...option,
                disabled: option.value === 'columns' && entityTypes.length === 0,
              }))}
              value={resolveGraphLayout(spec, entityTypes)}
              onValueChange={(layout) => {
                // An open preview would cover the layout chosen here.
                setArrangePreview(null)
                updateActiveViewSpec((prev) =>
                  prev.kind === 'graph' ? { ...prev, layout } : prev,
                )
              }}
              className="grid grid-cols-3 gap-1"
              optionClassName={BORDERED_OPTION}
            />
          )}

          {spec.kind === 'graph' && entityTypes.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="font-medium">Entity Types</span>
              {entityTypes.map((entity) => {
                const column = spec.columns?.[entity.type]
                return (
                  <div key={entity.type} className="flex items-center justify-between gap-2">
                    <Switch
                      className="min-w-0"
                      label={<span className="truncate">{entity.label}</span>}
                      checked={!activeView.filter.hiddenTypes.has(entity.type)}
                      onCheckedChange={() => toggleHiddenType(entity.type)}
                    />
                    <Popover>
                      <PopoverTrigger
                        render={<Button variant="ghost" size="small" />}
                        aria-label={`Configure ${entity.label} View`}
                        className="max-w-36"
                      >
                        <span className="truncate">
                          {graphColumnSummary(entity, column)}
                        </span>
                      </PopoverTrigger>
                      <PopoverContent side="left" align="start" title={entity.label}>
                        <GraphColumnControls entity={entity} />
                      </PopoverContent>
                    </Popover>
                  </div>
                )
              })}
            </div>
          )}

          {spec.kind === 'sheet' && (
            <div className="flex flex-col gap-2.5">
              <Field label="Entity Type">
                <Select
                  options={entityTypeOptions}
                  value={spec.config.entityType}
                  onValueChange={(entityType) =>
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'sheet'
                        ? {
                            ...prev,
                            config: changeSheetEntityType(
                              prev.config,
                              entityType,
                              document,
                            ),
                          }
                        : prev,
                    )
                  }
                />
              </Field>
              <Field label="Sort By">
                <Select
                  options={sheetSortOptions}
                  value={spec.config.sortKey ?? NONE_OPTION}
                  onValueChange={(value) =>
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'sheet'
                        ? {
                            ...prev,
                            config: {
                              ...prev.config,
                              sortKey: value === NONE_OPTION ? null : value,
                            },
                          }
                        : prev,
                    )
                  }
                />
              </Field>
              {spec.config.sortKey && (
                <ChoiceGroup
                  label="Sort Direction"
                  options={SORT_DIR_OPTIONS}
                  value={spec.config.sortDir}
                  onValueChange={(sortDir) =>
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'sheet'
                        ? { ...prev, config: { ...prev.config, sortDir } }
                        : prev,
                    )
                  }
                  className="grid grid-cols-2 gap-1"
                  optionClassName={BORDERED_OPTION}
                />
              )}
              <Field label="Group By">
                <Select
                  options={sheetGroupOptions}
                  value={spec.config.groupBy ?? NONE_OPTION}
                  onValueChange={(value) =>
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'sheet'
                        ? {
                            ...prev,
                            config: {
                              ...prev.config,
                              groupBy: value === NONE_OPTION ? null : value,
                            },
                          }
                        : prev,
                    )
                  }
                />
              </Field>
              <div className="flex flex-col gap-2 pt-0.5">
                <Switch
                  label="Align Neighbors"
                  checked={spec.config.alignNeighbors}
                  onCheckedChange={(alignNeighbors) =>
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'sheet'
                        ? {
                            ...prev,
                            config: { ...prev.config, alignNeighbors },
                          }
                        : prev,
                    )
                  }
                />
                <Switch
                  label="Compact Matches"
                  checked={spec.config.compactMatches}
                  onCheckedChange={(compactMatches) =>
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'sheet'
                        ? {
                            ...prev,
                            config: { ...prev.config, compactMatches },
                          }
                        : prev,
                    )
                  }
                />
              </div>
            </div>
          )}

          {(spec.kind === 'board' || spec.kind === 'timeline') && (
            <div className="flex flex-col gap-2.5">
              <Field label="Entity Type">
                <Select
                  options={entityTypeOptions}
                  value={spec.entityType}
                  onValueChange={(nextType) => {
                    const nextKey = pickDefaultAxisProperty(
                      document,
                      nextType,
                      spec.kind === 'timeline',
                    )
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'board' || prev.kind === 'timeline'
                        ? {
                            ...prev,
                            entityType: nextType,
                            propertyKey: nextKey,
                          }
                        : prev,
                    )
                  }}
                />
              </Field>
              <Field label="Property Axis">
                <Select
                  options={axisPropertyOptions}
                  value={spec.propertyKey || null}
                  disabled={axisPropertyOptions.length === 0}
                  placeholder={
                    axisPropertyOptions.length === 0
                      ? 'No Properties Available'
                      : 'Choose Property…'
                  }
                  onValueChange={(propertyKey) =>
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'board' || prev.kind === 'timeline'
                        ? { ...prev, propertyKey }
                        : prev,
                    )
                  }
                />
              </Field>
            </div>
          )}

          {spec.kind === 'matrix' && (
            <ChoiceGroup
              label="Matrix Mode"
              options={MATRIX_MODE_OPTIONS}
              value={spec.mode}
              onValueChange={(mode) =>
                updateActiveViewSpec((prev) =>
                  prev.kind === 'matrix'
                    ? convertMatrixMode(prev, mode, document)
                    : prev,
                )
              }
              className="grid grid-cols-2 gap-1"
              optionClassName={BORDERED_OPTION}
            />
          )}

          {spec.kind === 'matrix' && spec.mode === 'card-grid' && (
            <div className="flex flex-col gap-2.5">
              <Field label="Entity Type">
                <Select
                  options={entityTypeOptions}
                  value={matrixGridEntityType}
                  onValueChange={(nextType) =>
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'matrix' && prev.mode === 'card-grid'
                        ? createCardGrid(document, nextType)
                        : prev,
                    )
                  }
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Columns">
                  <Select
                    options={matrixDotOptions}
                    value={spec.colKey ?? null}
                    disabled={matrixDotOptions.length === 0}
                    placeholder="Select…"
                    onValueChange={(colKey) =>
                      updateActiveViewSpec((prev) =>
                        prev.kind === 'matrix' && prev.mode === 'card-grid'
                          ? { ...prev, colKey }
                          : prev,
                      )
                    }
                  />
                </Field>
                <Field label="Rows">
                  <Select
                    options={matrixDotOptions}
                    value={spec.rowKey ?? null}
                    disabled={matrixDotOptions.length === 0}
                    placeholder="Select…"
                    onValueChange={(rowKey) =>
                      updateActiveViewSpec((prev) =>
                        prev.kind === 'matrix' && prev.mode === 'card-grid'
                          ? { ...prev, rowKey }
                          : prev,
                      )
                    }
                  />
                </Field>
              </div>
            </div>
          )}

          {spec.kind === 'matrix' && spec.mode === 'relation-matrix' && (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-2">
                <Field label="Row Entity Type">
                  <Select
                    options={entityTypeOptions}
                    value={spec.rowType ?? null}
                    onValueChange={(rowType) =>
                      updateActiveViewSpec((prev) =>
                        prev.kind === 'matrix' &&
                        prev.mode === 'relation-matrix'
                          ? { ...prev, rowType }
                          : prev,
                      )
                    }
                  />
                </Field>
                <Field label="Column Entity Type">
                  <Select
                    options={entityTypeOptions}
                    value={spec.colType ?? null}
                    onValueChange={(colType) =>
                      updateActiveViewSpec((prev) =>
                        prev.kind === 'matrix' &&
                        prev.mode === 'relation-matrix'
                          ? { ...prev, colType }
                          : prev,
                      )
                    }
                  />
                </Field>
              </div>
              <ChoiceGroup
                label="Traversal Depth"
                options={MAX_HOPS_OPTIONS}
                value={String(spec.maxHops ?? 1) as '1' | '2'}
                onValueChange={(next) =>
                  updateActiveViewSpec((prev) =>
                    prev.kind === 'matrix' && prev.mode === 'relation-matrix'
                      ? { ...prev, maxHops: next === '2' ? 2 : 1 }
                      : prev,
                  )
                }
                className="grid grid-cols-2 gap-1"
                optionClassName={BORDERED_OPTION}
              />
            </div>
          )}

          {showEdgeControls && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <ChoiceGroup
                  label="Edge Visibility"
                  options={CURTAIN_CHOICES}
                  value={curtainMode}
                  onValueChange={setCurtainMode}
                  className="grid grid-cols-4 gap-1"
                  optionClassName={BORDERED_OPTION}
                />
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span>{curtainHint}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    Hold <Kbd>X</Kbd> for X-Ray
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Kbd>E</Kbd> to Cycle
                  </span>
                </div>
              </div>

              <ChoiceGroup
                label="Edge Labels"
                options={EDGE_LABEL_OPTIONS}
                value={edgeLabelMode}
                onValueChange={setEdgeLabelMode}
                className="grid grid-cols-3 gap-1"
                optionClassName={BORDERED_OPTION}
              />

              <Switch
                label="Semantic Edge Styles"
                checked={semanticEdgeStyles}
                onCheckedChange={setSemanticEdgeStyles}
              />
            </div>
          )}
        </div>

        <Separator />

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium tracking-wide text-muted uppercase">
              All Canvases
            </span>
            <span className="text-xs text-muted">Global</span>
          </div>

          <ChoiceGroup
            label="Edge Shape"
            options={EDGE_SHAPE_OPTIONS}
            value={edgeType}
            onValueChange={(next) => useSettings.setState({ edgeType: next })}
            className="grid grid-cols-3 gap-1"
            optionClassName={BORDERED_OPTION}
          />

          <ChoiceGroup
            label="Grid"
            options={GRID_OPTIONS}
            value={grid}
            onValueChange={(next) => useSettings.setState({ grid: next })}
            className="grid grid-cols-3 gap-1"
            optionClassName={BORDERED_OPTION}
          />

          <ChoiceGroup
            label="Structural Radar"
            options={RADAR_OPTIONS}
            value={radarMode}
            onValueChange={setRadarMode}
            className="grid grid-cols-3 gap-1"
            optionClassName={BORDERED_OPTION}
          />
        </div>
      </PopoverContent>
    </Popover>
  )
})
