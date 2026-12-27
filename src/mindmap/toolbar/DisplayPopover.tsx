import { ToolbarButton } from './ToolbarButton'
import { UiIcon } from '../../components/ui/icons'
import {
  ITEM_STYLE_OPTIONS,
  MAX_HOPS_OPTIONS,
  EDGE_SHAPE_OPTIONS,
  GRID_OPTIONS,
  choices,
} from '../controls/options'
import { memo, useMemo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { Field } from '../../components/ui/field'
import { Kbd } from '../../components/ui/kbd'
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover'
import { Select, type SelectOption } from '../../components/ui/select'
import { Separator } from '../../components/ui/separator'
import { Switch } from '../../components/ui/switch'
import type { GroupItemStyle } from '../../graph/layouts/groups'
import type { EntityNodeType } from '../../graph/model'
import { getTypePropertyStats } from '../../graph/queries'
import { getSelectedNodeIds } from '../../graph/state'
import { graphColumnSummary } from '../entity-types/graph-column-summary'
import { GraphColumnControls } from '../entity-types/GraphColumnControls'
import { CURTAIN_OPTIONS, getDotPropertyOptions, entityOptions, axisProperties } from '../explore/explore-helpers'
import { useReturnFocus } from '../hooks/use-return-focus'
import {
  getActiveView,
  GRAPH_VIEW_ID,
  hasDirtyGrouping,
  resolveCurtainMode,
  resolveGraphLayout,
  useExploreStore,
  type GraphViewConfig,
  type EdgeLabelMode,
  type RadarMode,
} from '../state/explore'
import { useSettings } from '../state/settings'
import { useEntityTypes, useGraph } from '../state/store'
import {
  type MatrixViewConfig,
  changeSheetEntityType,
  convertMatrixMode,
  convertViewSpec,
  createCardGrid,
  NAME_SORT_KEY,
  pickDefaultAxisProperty,
  VIEW_KIND_LABELS,
  VIEW_KINDS,
} from './view-kinds'
import { ViewKindIcon } from './ViewKindIcon'

const NONE_OPTION = '__none__'
const BORDERED_OPTION = 'border-border data-checked:border-foreground'

type PrimaryGroupMode = 'none' | 'entity-type' | 'property' | '2d-grid' | 'relation-matrix'

const PRIMARY_GROUP_OPTIONS = choices<PrimaryGroupMode>({
  none: 'None',
  'entity-type': 'Entity Type',
  property: 'Property',
  '2d-grid': '2D Grid',
  'relation-matrix': 'Relations',
})

const EDGE_LABEL_OPTIONS = choices<EdgeLabelMode>({ auto: 'Auto', always: 'Always', off: 'Off' })

const SORT_DIR_OPTIONS = choices({ asc: 'Asc', desc: 'Desc' })

const RADAR_OPTIONS = choices<RadarMode>({ auto: 'Auto', open: 'Open', closed: 'Closed' })

/** Unified presentation & grouping editor shared identically across every view. */
export const DisplayPopover = memo(function DisplayPopover() {
  const document = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)
  const entityTypes = useEntityTypes()

  const activeView = useExploreStore(getActiveView)
  const {
    toggleHiddenType,
    setCurtainMode,
    setEdgeLabelMode,
    setSemanticEdgeStyles,
    setRadarMode,
    updateActiveViewSpec,
    setArrangePreview,
    setDefaultItemStyle,
    setSubGroupBy,
    setViewSort,
    tidyView,
    addManualFrame,
    removeManualFrame,
  } = useExploreStore.getState()
  const { curtainMode, edgeLabelMode, semanticEdgeStyles } = activeView.display
  const radarMode = useExploreStore((state) => state.radarMode)

  const grid = useSettings((settings) => settings.grid)
  const edgeType = useSettings((settings) => settings.edgeType)

  const [isOpen, setIsOpen] = useState(false)
  const finalFocus = useReturnFocus(isOpen)

  const { spec, grouping } = activeView
  const isHomeGraph = activeView.id === GRAPH_VIEW_ID

  const resolvedAuto = resolveCurtainMode('auto', document.edges.length)
  const activeCurtainOption = CURTAIN_OPTIONS.find((opt) => opt.value === curtainMode)
  const curtainLabel = activeCurtainOption?.label ?? curtainMode

  const entityTypeOptions = useMemo(() => entityOptions(document, true), [document])

  const graphMode = spec.kind === 'graph' ? spec.groupingMode : undefined
  const layout = spec.kind === 'graph' && !graphMode ? resolveGraphLayout(spec, entityTypes) : null
  const sheet = spec.kind === 'sheet' ? spec.config : null
  const axis =
    spec.kind === 'board' || spec.kind === 'timeline' ? spec : graphMode?.kind === 'property' ? graphMode : null
  const gridSpec =
    spec.kind === 'matrix' && spec.mode === 'card-grid' ? spec : graphMode?.kind === '2d-grid' ? graphMode : null
  const isRelationMatrix = spec.kind === 'matrix' && spec.mode === 'relation-matrix'
  const primaryGroupMode: PrimaryGroupMode = isRelationMatrix
    ? 'relation-matrix'
    : gridSpec
      ? '2d-grid'
      : axis
        ? 'property'
        : sheet || layout === 'columns'
          ? 'entity-type'
          : 'none'
  const showEdgeControls = spec.kind !== 'matrix'
  const isCloudGraph = layout === 'cloud'
  const fallbackType = entityTypeOptions[0]?.value
  const scopedEntityType =
    sheet?.entityType ?? (axis || gridSpec ? (axis?.entityType ?? gridSpec?.entityType ?? fallbackType) : null)
  const activePropertyKey = axis?.propertyKey ?? ''
  const activeIsTimeline = axis?.kind === 'timeline' || (axis?.kind === 'property' && Boolean(axis.isTimeline))

  // Aggregate property stats for the scoped type (or across all visible types).
  const sharedPropertyStats = useMemo(() => {
    if (scopedEntityType) {
      return getTypePropertyStats(document, scopedEntityType)
    }
    const merged = new Map<string, ReturnType<typeof getTypePropertyStats>[number]>()
    for (const entity of entityTypes) {
      if (activeView.filter.hiddenTypes.has(entity.type)) continue
      for (const stat of getTypePropertyStats(document, entity.type)) {
        const existing = merged.get(stat.key)
        if (!existing || stat.distinctValues.length > existing.distinctValues.length) merged.set(stat.key, stat)
      }
    }
    return [...merged.values()]
  }, [document, scopedEntityType, entityTypes, activeView.filter.hiddenTypes])

  const propertyAxisOptions = useMemo<SelectOption<string>[]>(() => {
    if (!axis || !scopedEntityType) return []
    const ordered = axisProperties(document, scopedEntityType, activeIsTimeline)
    const options = ordered.map((stat) => ({
      value: stat.key,
      label: `${stat.key} · ${stat.distinctValues.length}`,
    }))
    if (activePropertyKey && !ordered.some(({ key }) => key === activePropertyKey)) {
      options.push({ value: activePropertyKey, label: activePropertyKey })
    }
    return options
  }, [document, scopedEntityType, axis, activeIsTimeline, activePropertyKey])

  const matrixDotOptions = useMemo(
    () => (gridSpec && scopedEntityType ? getDotPropertyOptions(document, scopedEntityType) : []),
    [document, gridSpec, scopedEntityType],
  )

  const activeSubGroupBy = sheet?.groupBy ?? grouping.subGroupBy
  const activeSort = sheet?.sortKey ? { key: sheet.sortKey, dir: sheet.sortDir } : grouping.sort
  const { subGroupOptions, sortOptions } = useMemo(() => {
    const subGroups = new Map([[NONE_OPTION, 'None']])
    const sorts = new Map([...subGroups, [NAME_SORT_KEY, 'Name'] as const])
    for (const { key, isCurrency } of sharedPropertyStats) {
      if (!isCurrency && key !== activePropertyKey && !subGroups.has(key)) subGroups.set(key, key)
      if (!sorts.has(key)) sorts.set(key, key)
    }
    if (activeSubGroupBy && !subGroups.has(activeSubGroupBy)) subGroups.set(activeSubGroupBy, activeSubGroupBy)
    for (const { id, label } of sheet?.rollups ?? []) {
      if (!sorts.has(id)) sorts.set(id, label)
    }
    const options = (map: Map<string, string>) => Array.from(map, ([value, label]) => ({ value, label }))
    return { subGroupOptions: options(subGroups), sortOptions: options(sorts) }
  }, [sharedPropertyStats, activePropertyKey, activeSubGroupBy, sheet?.rollups])

  const effectiveDefaultItemStyle: GroupItemStyle =
    grouping.defaultItemStyle ?? (spec.kind === 'sheet' ? 'table' : 'list')

  const isDirty = hasDirtyGrouping(grouping)
  const selectedIds = getSelectedNodeIds(selection)

  const changeRelation = (patch: Partial<Pick<MatrixViewConfig, 'rowType' | 'colType' | 'maxHops'>>) =>
    updateActiveViewSpec((prev) =>
      prev.kind === 'matrix' && prev.mode === 'relation-matrix' ? { ...prev, ...patch } : prev,
    )

  const handlePrimaryGroupChange = (mode: PrimaryGroupMode) => {
    setArrangePreview(null)
    const entityType = scopedEntityType ?? fallbackType
    updateActiveViewSpec((prev) => {
      if (isHomeGraph && prev.kind !== 'graph') return prev
      if (mode === 'none' || mode === 'entity-type') {
        const { groupingMode: _drop, ...graph } =
          isHomeGraph && prev.kind === 'graph' ? prev : { kind: 'graph' as const }
        return { ...graph, layout: mode === 'none' ? 'freeform' : 'columns' }
      }
      if (isHomeGraph && prev.kind === 'graph') {
        if (!entityType || mode === 'relation-matrix') return prev
        if (mode === '2d-grid') return groupGraphByGrid(prev, entityType)
        const propertyKey = pickDefaultAxisProperty(document, entityType, false)
        return { ...prev, groupingMode: { kind: mode, entityType, propertyKey, isTimeline: false } }
      }
      if (mode === 'property') return convertViewSpec(prev, 'board', document)
      const next = convertViewSpec(prev, 'matrix', document)
      return next.kind === 'matrix'
        ? convertMatrixMode(next, mode === '2d-grid' ? 'card-grid' : 'relation-matrix', document)
        : next
    })
  }

  const curtainHint =
    curtainMode === 'auto'
      ? `Auto · ${resolvedAuto === 'quiet' ? 'Quiet' : 'All'}`
      : (activeCurtainOption?.hint ?? '')

  function groupGraphByGrid(prev: GraphViewConfig, entityType: EntityNodeType): GraphViewConfig {
    const { colKey, rowKey } = createCardGrid(document, entityType)
    return colKey && rowKey ? { ...prev, groupingMode: { kind: '2d-grid', entityType, colKey, rowKey } } : prev
  }

  const changeScope = (entityType: EntityNodeType) =>
    updateActiveViewSpec((prev) => {
      if (prev.kind === 'sheet')
        return { ...prev, config: changeSheetEntityType(prev.config, entityType, document) }
      if (prev.kind === 'matrix') return prev.mode === 'card-grid' ? createCardGrid(document, entityType) : prev
      if (prev.kind !== 'graph') {
        return {
          ...prev,
          entityType,
          propertyKey: pickDefaultAxisProperty(document, entityType, prev.kind === 'timeline'),
        }
      }
      const mode = prev.groupingMode
      if (!mode) return prev
      if (mode.kind === 'property') {
        const propertyKey = pickDefaultAxisProperty(document, entityType, Boolean(mode.isTimeline))
        return { ...prev, groupingMode: { ...mode, entityType, propertyKey } }
      }
      return groupGraphByGrid(prev, entityType)
    })

  const changeAxis = (patch: { propertyKey?: string; isTimeline?: boolean }) =>
    updateActiveViewSpec((prev) => {
      if (prev.kind === 'board' || prev.kind === 'timeline') {
        const timeline = patch.isTimeline ?? prev.kind === 'timeline'
        return {
          ...prev,
          kind: timeline ? 'timeline' : 'board',
          propertyKey: patch.propertyKey ?? prev.propertyKey,
        }
      }
      return prev.kind === 'graph' && prev.groupingMode?.kind === 'property'
        ? { ...prev, groupingMode: { ...prev.groupingMode, ...patch } }
        : prev
    })

  const changeGrid = (key: 'colKey' | 'rowKey', value: string) =>
    updateActiveViewSpec((prev) => {
      if (prev.kind === 'matrix' && prev.mode === 'card-grid') return { ...prev, [key]: value }
      return prev.kind === 'graph' && prev.groupingMode?.kind === '2d-grid'
        ? { ...prev, groupingMode: { ...prev.groupingMode, [key]: value } }
        : prev
    })

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger render={<ToolbarButton />}>
        <UiIcon width="13" height="13">
          <path d="M2 4h5M10 4h4M2 8h2M7 8h7M2 12h8M13 12h1" />
          <rect x="7" y="2.5" width="3" height="3" />
          <rect x="4" y="6.5" width="3" height="3" />
          <rect x="10" y="10.5" width="3" height="3" />
        </UiIcon>
        <span>Display</span>
        {showEdgeControls && curtainMode !== 'auto' && (
          <span className="text-xs text-muted">· {curtainLabel}</span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" finalFocus={finalFocus} className="max-h-[82vh] w-84 gap-3 overflow-y-auto">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium tracking-wide text-muted uppercase">This View</span>
            <div className="flex items-center gap-1.5">
              {isDirty && (
                <Button variant="ghost" size="small" className="h-6 border-border px-2 text-xs" onClick={tidyView}>
                  Tidy View
                </Button>
              )}
              <span className="flex items-center gap-1.5 border border-border px-1.5 py-0.5 text-xs">
                <ViewKindIcon kind={spec.kind} size={12} />
                {VIEW_KIND_LABELS[spec.kind]}
              </span>
            </div>
          </div>

          {!isHomeGraph && (
            <ChoiceGroup
              label="View Preset"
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
              onValueChange={(kind) => updateActiveViewSpec((prev) => convertViewSpec(prev, kind, document))}
              className="grid grid-cols-5 gap-1"
              optionClassName={`${BORDERED_OPTION} h-11`}
            />
          )}

          {/* 1. Primary Group By (Uniform across every view) */}
          <ChoiceGroup
            label="Group By"
            options={PRIMARY_GROUP_OPTIONS.filter((opt) => !isHomeGraph || opt.value !== 'relation-matrix').map(
              (option) => ({
                ...option,
                disabled: option.value !== 'none' && entityTypes.length === 0,
              }),
            )}
            value={primaryGroupMode}
            onValueChange={handlePrimaryGroupChange}
            className={isHomeGraph ? 'grid grid-cols-4 gap-1' : 'grid grid-cols-3 gap-1'}
            optionClassName={BORDERED_OPTION}
          />

          {/* None (Freeform) options: Cloud toggle & Manual Frames */}
          {primaryGroupMode === 'none' && spec.kind === 'graph' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Switch
                  label="Cloud Arrangement"
                  checked={isCloudGraph}
                  onCheckedChange={(checked) => {
                    setArrangePreview(null)
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'graph' ? { ...prev, layout: checked ? 'cloud' : 'freeform' } : prev,
                    )
                  }}
                />
                {!isCloudGraph && (
                  <Button
                    variant="ghost"
                    size="small"
                    disabled={selectedIds.length === 0}
                    className="h-7 border-border px-2 text-xs"
                    onClick={() => addManualFrame(`Frame ${(grouping.frames?.length ?? 0) + 1}`, selectedIds)}
                  >
                    Frame Selection
                  </Button>
                )}
              </div>
              {grouping.frames && grouping.frames.length > 0 && (
                <div className="flex flex-col gap-1 border border-border p-2">
                  <span className="text-xs font-medium text-muted">Frames</span>
                  {grouping.frames.map((frame) => (
                    <div key={frame.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate">
                        {frame.label} <span className="text-muted tabular-nums">· {frame.nodeIds.length}</span>
                      </span>
                      <Button
                        variant="ghost"
                        size="small"
                        className="h-6 px-1.5 text-xs"
                        onClick={() => removeManualFrame(frame.id)}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Scope: Single-Type selector for Table / Property / 2D Grid */}
          {scopedEntityType && !isRelationMatrix && (
            <Field label="Scope Entity Type">
              <Select options={entityTypeOptions} value={scopedEntityType} onValueChange={changeScope} />
            </Field>
          )}

          {/* Property Grouping Controls (Board / Timeline) */}
          {primaryGroupMode === 'property' && (
            <div className="flex flex-col gap-2.5">
              <Field label="Property Axis">
                <Select
                  options={propertyAxisOptions}
                  value={activePropertyKey || null}
                  disabled={propertyAxisOptions.length === 0}
                  placeholder={propertyAxisOptions.length === 0 ? 'No Properties Available' : 'Choose Property…'}
                  onValueChange={(propertyKey) => changeAxis({ propertyKey })}
                />
              </Field>
              <Switch
                label="Timeline Arcs & Ruler"
                checked={activeIsTimeline}
                onCheckedChange={(isTimeline) => changeAxis({ isTimeline })}
              />
            </div>
          )}

          {/* 2D Grid Controls */}
          {primaryGroupMode === '2d-grid' && (
            <div className="grid grid-cols-2 gap-2">
              {(['colKey', 'rowKey'] as const).map((key) => (
                <Field key={key} label={key === 'colKey' ? 'Columns' : 'Rows'}>
                  <Select
                    options={matrixDotOptions}
                    value={gridSpec?.[key] ?? null}
                    disabled={!matrixDotOptions.length}
                    placeholder="Select…"
                    onValueChange={(value) => changeGrid(key, value)}
                  />
                </Field>
              ))}
            </div>
          )}

          {/* Relation Matrix Controls */}
          {isRelationMatrix && (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-2">
                {(['rowType', 'colType'] as const).map((key) => (
                  <Field key={key} label={key === 'rowType' ? 'Row Entity Type' : 'Column Entity Type'}>
                    <Select
                      options={entityTypeOptions}
                      value={spec[key] ?? null}
                      onValueChange={(value) => changeRelation({ [key]: value })}
                    />
                  </Field>
                ))}
              </div>
              <ChoiceGroup
                label="Traversal Depth"
                options={MAX_HOPS_OPTIONS}
                value={String(spec.maxHops ?? 1) as '1' | '2'}
                onValueChange={(next) => changeRelation({ maxHops: next === '2' ? 2 : 1 })}
                className="grid grid-cols-2 gap-1"
                optionClassName={BORDERED_OPTION}
              />
            </div>
          )}

          {/* 2. Uniform Sub-Group By, Item Style, Sort By (Exposed on EVERY non-relation-matrix grouped view) */}
          {!isRelationMatrix && primaryGroupMode !== 'none' && (
            <div className="flex flex-col gap-2.5 border-t border-border pt-2.5">
              {primaryGroupMode !== '2d-grid' && (
                <Field label="Sub-Group By">
                  <Select
                    options={subGroupOptions}
                    value={activeSubGroupBy ?? NONE_OPTION}
                    onValueChange={(value) => setSubGroupBy(value === NONE_OPTION ? null : value)}
                  />
                </Field>
              )}

              <ChoiceGroup
                label="Item Style"
                options={ITEM_STYLE_OPTIONS}
                value={effectiveDefaultItemStyle}
                onValueChange={setDefaultItemStyle}
                className="grid grid-cols-4 gap-1"
                optionClassName={BORDERED_OPTION}
              />

              <Field label="Sort By">
                <Select
                  options={sortOptions}
                  value={activeSort?.key ?? NONE_OPTION}
                  onValueChange={(value) =>
                    setViewSort(value === NONE_OPTION ? null : { key: value, dir: activeSort?.dir ?? 'asc' })
                  }
                />
              </Field>

              {activeSort && (
                <ChoiceGroup
                  label="Sort Direction"
                  options={SORT_DIR_OPTIONS}
                  value={activeSort.dir}
                  onValueChange={(dir) => setViewSort({ key: activeSort.key, dir })}
                  className="grid grid-cols-2 gap-1"
                  optionClassName={BORDERED_OPTION}
                />
              )}
            </div>
          )}

          {/* Scope: Per-Entity-Type visibility & column overrides for All-Types Graph views */}
          {spec.kind === 'graph' && !graphMode && entityTypes.length > 0 && (
            <div className="flex flex-col gap-1 border-t border-border pt-2.5">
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
                        <span className="truncate">{graphColumnSummary(entity, column, grouping)}</span>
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
            <div className="flex flex-col gap-2 pt-0.5">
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
          )}

          {showEdgeControls && (
            <div className="flex flex-col gap-3 border-t border-border pt-2.5">
              <div className="flex flex-col gap-1.5">
                <ChoiceGroup
                  label="Edge Visibility"
                  options={CURTAIN_OPTIONS}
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
            <span className="text-xs font-medium tracking-wide text-muted uppercase">All Canvases</span>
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
