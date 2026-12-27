import { ITEM_STYLE_OPTIONS, MAX_HOPS_OPTIONS, EDGE_SHAPE_OPTIONS, GRID_OPTIONS } from '../controls/options'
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
  type EdgeLabelMode,
  type RadarMode,
} from '../state/explore'
import { useSettings } from '../state/settings'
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
} from './view-kinds'
import { ViewKindIcon } from './ViewKindIcon'

const NONE_OPTION = '__none__'
const BORDERED_OPTION = 'border-border data-checked:border-foreground'

type PrimaryGroupMode = 'none' | 'entity-type' | 'property' | '2d-grid' | 'relation-matrix'

const PRIMARY_GROUP_OPTIONS: readonly {
  value: PrimaryGroupMode
  label: string
}[] = [
  { value: 'none', label: 'None' },
  { value: 'entity-type', label: 'Entity Type' },
  { value: 'property', label: 'Property' },
  { value: '2d-grid', label: '2D Grid' },
  { value: 'relation-matrix', label: 'Relations' },
]

const EDGE_LABEL_OPTIONS: readonly { value: EdgeLabelMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'always', label: 'Always' },
  { value: 'off', label: 'Off' },
]

const SORT_DIR_OPTIONS: readonly { value: 'asc' | 'desc'; label: string }[] = [
  { value: 'asc', label: 'Asc' },
  { value: 'desc', label: 'Desc' },
]

const RADAR_OPTIONS: readonly { value: RadarMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
]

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

  const spec = activeView.spec
  const grouping = activeView.grouping
  const isHomeGraph = activeView.id === GRAPH_VIEW_ID

  const resolvedAuto = resolveCurtainMode('auto', document.edges.length)
  const activeCurtainOption = CURTAIN_OPTIONS.find((opt) => opt.value === curtainMode)
  const curtainLabel = activeCurtainOption?.label ?? curtainMode

  const entityTypeOptions = useMemo(() => entityOptions(document, true), [document])

  // Derive the active orthogonal Primary Group Mode from any ViewConfig.
  const primaryGroupMode: PrimaryGroupMode = (() => {
    if (spec.kind === 'graph') {
      if (spec.groupingMode?.kind === 'property') return 'property'
      if (spec.groupingMode?.kind === '2d-grid') return '2d-grid'
      return resolveGraphLayout(spec, entityTypes) === 'columns' ? 'entity-type' : 'none'
    }
    if (spec.kind === 'sheet') return 'entity-type'
    if (spec.kind === 'board' || spec.kind === 'timeline') return 'property'
    return spec.mode === 'relation-matrix' ? 'relation-matrix' : '2d-grid'
  })()

  const isRelationMatrix = primaryGroupMode === 'relation-matrix'
  const showEdgeControls = spec.kind !== 'matrix'
  const isCloudGraph =
    spec.kind === 'graph' && !spec.groupingMode && resolveGraphLayout(spec, entityTypes) === 'cloud'

  // Determine the scoped entity type (if single-type) or null (all types).
  const scopedEntityType: EntityNodeType | null = (() => {
    if (spec.kind === 'sheet') return spec.config.entityType
    if (spec.kind === 'board' || spec.kind === 'timeline') return spec.entityType
    if (spec.kind === 'matrix' && spec.mode === 'card-grid') {
      return spec.entityType ?? entityTypeOptions[0]?.value ?? null
    }
    if (spec.kind === 'graph' && spec.groupingMode?.kind === 'property') {
      return spec.groupingMode.entityType ?? entityTypeOptions[0]?.value ?? null
    }
    if (spec.kind === 'graph' && spec.groupingMode?.kind === '2d-grid') {
      return spec.groupingMode.entityType
    }
    return null
  })()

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

  // Active Property axis config (for Board, Timeline, or Graph property grouping).
  const activePropertyKey =
    spec.kind === 'board' || spec.kind === 'timeline'
      ? spec.propertyKey
      : spec.kind === 'graph' && spec.groupingMode?.kind === 'property'
        ? spec.groupingMode.propertyKey
        : ''
  const activeIsTimeline =
    spec.kind === 'timeline'
      ? true
      : spec.kind === 'graph' && spec.groupingMode?.kind === 'property'
        ? Boolean(spec.groupingMode.isTimeline)
        : false

  const propertyAxisOptions = useMemo<SelectOption<string>[]>(() => {
    const targetType = scopedEntityType ?? entityTypeOptions[0]?.value
    if (!targetType) return []
    const ordered = axisProperties(document, targetType, activeIsTimeline)
    const options = ordered.map((stat) => ({
      value: stat.key,
      label: `${stat.key} · ${stat.distinctValues.length}`,
    }))
    if (activePropertyKey && !ordered.some(({ key }) => key === activePropertyKey)) {
      options.push({ value: activePropertyKey, label: activePropertyKey })
    }
    return options
  }, [document, scopedEntityType, entityTypeOptions, activeIsTimeline, activePropertyKey])

  const matrixDotOptions = useMemo<SelectOption<string>[]>(() => {
    const targetType = scopedEntityType ?? entityTypeOptions[0]?.value
    if (!targetType) return []
    return getDotPropertyOptions(document, targetType)
  }, [document, scopedEntityType, entityTypeOptions])

  const activeSubGroupBy =
    spec.kind === 'sheet' ? (spec.config.groupBy ?? grouping.subGroupBy ?? null) : (grouping.subGroupBy ?? null)

  const subGroupOptions = useMemo<SelectOption<string>[]>(() => {
    const options: SelectOption<string>[] = [{ value: NONE_OPTION, label: 'None' }]
    const seen = new Set<string>([NONE_OPTION])
    for (const stat of sharedPropertyStats) {
      if (stat.isCurrency || stat.key === activePropertyKey || seen.has(stat.key)) {
        continue
      }
      seen.add(stat.key)
      options.push({ value: stat.key, label: stat.key })
    }
    if (activeSubGroupBy && !seen.has(activeSubGroupBy)) {
      options.push({ value: activeSubGroupBy, label: activeSubGroupBy })
    }
    return options
  }, [sharedPropertyStats, activePropertyKey, activeSubGroupBy])

  const activeSort =
    spec.kind === 'sheet'
      ? spec.config.sortKey
        ? { key: spec.config.sortKey, dir: spec.config.sortDir }
        : (grouping.sort ?? null)
      : (grouping.sort ?? null)

  const sortOptions = useMemo<SelectOption<string>[]>(() => {
    const options: SelectOption<string>[] = [
      { value: NONE_OPTION, label: 'None' },
      { value: NAME_SORT_KEY, label: 'Name' },
    ]
    const seen = new Set<string>([NONE_OPTION, NAME_SORT_KEY])
    for (const stat of sharedPropertyStats) {
      if (seen.has(stat.key)) continue
      seen.add(stat.key)
      options.push({ value: stat.key, label: stat.key })
    }
    if (spec.kind === 'sheet') {
      for (const rollup of spec.config.rollups) {
        if (seen.has(rollup.id)) continue
        seen.add(rollup.id)
        options.push({ value: rollup.id, label: rollup.label })
      }
    }
    return options
  }, [sharedPropertyStats, spec])

  const effectiveDefaultItemStyle: GroupItemStyle =
    grouping.defaultItemStyle ?? (spec.kind === 'sheet' ? 'table' : 'list')

  const isDirty = hasDirtyGrouping(grouping)
  const selectedIds = getSelectedNodeIds(selection)

  const handlePrimaryGroupChange = (mode: PrimaryGroupMode) => {
    setArrangePreview(null)
    const fallbackType = scopedEntityType ?? entityTypeOptions[0]?.value

    if (isHomeGraph) {
      updateActiveViewSpec((prev) => {
        if (prev.kind !== 'graph') return prev
        if (mode === 'none' || mode === 'entity-type') {
          const { groupingMode: _drop, ...rest } = prev
          return { ...rest, layout: mode === 'none' ? 'freeform' : 'columns' }
        }
        if (mode === 'property' && fallbackType) {
          return {
            ...prev,
            groupingMode: {
              kind: 'property',
              entityType: fallbackType,
              propertyKey: pickDefaultAxisProperty(document, fallbackType, false),
              isTimeline: false,
            },
          }
        }
        if (mode === '2d-grid' && fallbackType) {
          const gridSpec = createCardGrid(document, fallbackType)
          if (gridSpec.colKey && gridSpec.rowKey) {
            return {
              ...prev,
              groupingMode: {
                kind: '2d-grid',
                entityType: fallbackType,
                colKey: gridSpec.colKey,
                rowKey: gridSpec.rowKey,
              },
            }
          }
        }
        return prev
      })
      return
    }

    updateActiveViewSpec((prev) => {
      if (mode === 'none') {
        return { kind: 'graph', layout: 'freeform' }
      }
      if (mode === 'entity-type') {
        return { kind: 'graph', layout: 'columns' }
      }
      if (mode === 'property') {
        return convertViewSpec(prev, 'board', document)
      }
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

  const gridSpec =
    spec.kind === 'matrix' && spec.mode === 'card-grid'
      ? spec
      : spec.kind === 'graph' && spec.groupingMode?.kind === '2d-grid'
        ? spec.groupingMode
        : null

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
      const { colKey, rowKey } = createCardGrid(document, entityType)
      return colKey && rowKey ? { ...prev, groupingMode: { kind: '2d-grid', entityType, colKey, rowKey } } : prev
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
          {spec.kind === 'matrix' && spec.mode === 'relation-matrix' && (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-2">
                {(['rowType', 'colType'] as const).map((key) => (
                  <Field key={key} label={key === 'rowType' ? 'Row Entity Type' : 'Column Entity Type'}>
                    <Select
                      options={entityTypeOptions}
                      value={spec[key] ?? null}
                      onValueChange={(value) =>
                        updateActiveViewSpec((prev) =>
                          prev.kind === 'matrix' && prev.mode === 'relation-matrix'
                            ? { ...prev, [key]: value }
                            : prev,
                        )
                      }
                    />
                  </Field>
                ))}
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
          {spec.kind === 'graph' && !spec.groupingMode && entityTypes.length > 0 && (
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
