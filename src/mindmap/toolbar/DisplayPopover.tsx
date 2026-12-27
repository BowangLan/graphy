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
import type { GroupItemStyle } from '../../graph/layouts/groups'
import { isEntityNode, type EntityNodeType } from '../../graph/model'
import { getTypePropertyStats } from '../../graph/queries'
import { getSelectedNodeIds } from '../../graph/state'
import { graphColumnSummary } from '../entity-types/graph-column-summary'
import { GraphColumnControls } from '../entity-types/GraphColumnControls'
import {
  CURTAIN_OPTIONS,
  getDotPropertyOptions,
  getEntityTypeLabel,
} from '../explore/explore-helpers'
import { useReturnFocus } from '../hooks/use-return-focus'
import {
  getActiveView,
  GRAPH_VIEW_ID,
  hasDirtyGrouping,
  resolveCurtainMode,
  resolveGraphLayout,
  useExploreStore,
  type CurtainMode,
  type EdgeLabelMode,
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
} from './view-kinds'
import { ViewKindIcon } from './ViewKindIcon'

const NONE_OPTION = '__none__'
const BORDERED_OPTION = 'border-border data-checked:border-foreground'

type PrimaryGroupMode =
  | 'none'
  | 'entity-type'
  | 'property'
  | '2d-grid'
  | 'relation-matrix'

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

const ITEM_STYLE_OPTIONS: readonly {
  value: GroupItemStyle
  label: string
}[] = [
  { value: 'list', label: 'List' },
  { value: 'grid', label: 'Grid' },
  { value: 'table', label: 'Table' },
  { value: 'free', label: 'Free' },
]

const CURTAIN_CHOICES: readonly { value: CurtainMode; label: string }[] =
  CURTAIN_OPTIONS.map(({ value, label }) => ({ value, label }))

const EDGE_LABEL_OPTIONS: readonly { value: EdgeLabelMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'always', label: 'Always' },
  { value: 'off', label: 'Off' },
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

/** Unified presentation & grouping editor shared identically across every view. */
export const DisplayPopover = memo(function DisplayPopover() {
  const document = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)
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
  const setDefaultItemStyle = useExploreStore(
    (state) => state.setDefaultItemStyle,
  )
  const setSubGroupBy = useExploreStore((state) => state.setSubGroupBy)
  const setViewSort = useExploreStore((state) => state.setViewSort)
  const tidyView = useExploreStore((state) => state.tidyView)
  const addManualFrame = useExploreStore((state) => state.addManualFrame)
  const removeManualFrame = useExploreStore((state) => state.removeManualFrame)

  const grid = useSettings((settings) => settings.grid)
  const edgeType = useSettings((settings) => settings.edgeType)

  const [isOpen, setIsOpen] = useState(false)
  const finalFocus = useReturnFocus(isOpen)

  const activeView = useMemo(
    () => getActiveView({ views, activeViewId }),
    [views, activeViewId],
  )
  const spec = activeView.spec
  const grouping = activeView.grouping
  const isHomeGraph = activeView.id === GRAPH_VIEW_ID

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

  // Derive the active orthogonal Primary Group Mode from any ViewConfig.
  const primaryGroupMode: PrimaryGroupMode = (() => {
    if (spec.kind === 'graph') {
      if (spec.groupingMode?.kind === 'property') return 'property'
      if (spec.groupingMode?.kind === '2d-grid') return '2d-grid'
      return resolveGraphLayout(spec, entityTypes) === 'columns'
        ? 'entity-type'
        : 'none'
    }
    if (spec.kind === 'sheet') return 'entity-type'
    if (spec.kind === 'board' || spec.kind === 'timeline') return 'property'
    return spec.mode === 'relation-matrix' ? 'relation-matrix' : '2d-grid'
  })()

  const isRelationMatrix = primaryGroupMode === 'relation-matrix'
  const showEdgeControls = spec.kind !== 'matrix'
  const isCloudGraph =
    spec.kind === 'graph' &&
    !spec.groupingMode &&
    resolveGraphLayout(spec, entityTypes) === 'cloud'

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
    const merged = new Map<
      string,
      { key: string; distinctCount: number; isCurrency: boolean; isNumeric: boolean }
    >()
    for (const entity of entityTypes) {
      if (activeView.filter.hiddenTypes.has(entity.type)) continue
      for (const stat of getTypePropertyStats(document, entity.type)) {
        const existing = merged.get(stat.key)
        if (!existing || stat.distinctValues.length > existing.distinctCount) {
          merged.set(stat.key, {
            key: stat.key,
            distinctCount: stat.distinctValues.length,
            isCurrency: stat.isCurrency,
            isNumeric: stat.isNumeric,
          })
        }
      }
    }
    return [...merged.values()].map((entry) => ({
      key: entry.key,
      distinctValues: new Array(entry.distinctCount),
      isCurrency: entry.isCurrency,
      isNumeric: entry.isNumeric,
    }))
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
    const stats = getTypePropertyStats(document, targetType)
    const ordered = activeIsTimeline
      ? [...stats].sort((a, b) => {
          const aDate = /year|date|quarter|month|released/i.test(a.key) ? 0 : 1
          const bDate = /year|date|quarter|month|released/i.test(b.key) ? 0 : 1
          if (aDate !== bDate) return aDate - bDate
          if (a.isNumeric !== b.isNumeric) return a.isNumeric ? -1 : 1
          return b.coverage - a.coverage
        })
      : stats
    const options = ordered.map((stat) => ({
      value: stat.key,
      label: `${stat.key} · ${stat.distinctValues.length}`,
    }))
    if (
      activePropertyKey &&
      !stats.some(({ key }) => key === activePropertyKey)
    ) {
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
    spec.kind === 'sheet'
      ? (spec.config.groupBy ?? grouping.subGroupBy ?? null)
      : (grouping.subGroupBy ?? null)

  const subGroupOptions = useMemo<SelectOption<string>[]>(() => {
    const options: SelectOption<string>[] = [
      { value: NONE_OPTION, label: 'None' },
    ]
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
        if (mode === 'none') {
          const { groupingMode: _drop, ...rest } = prev
          return { ...rest, layout: 'freeform' }
        }
        if (mode === 'entity-type') {
          const { groupingMode: _drop, ...rest } = prev
          return { ...rest, layout: 'columns' }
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
      if (mode === '2d-grid') {
        const next = convertViewSpec(prev, 'matrix', document)
        return next.kind === 'matrix'
          ? convertMatrixMode(next, 'card-grid', document)
          : next
      }
      const next = convertViewSpec(prev, 'matrix', document)
      return next.kind === 'matrix'
        ? convertMatrixMode(next, 'relation-matrix', document)
        : next
    })
  }

  const curtainHint =
    curtainMode === 'auto'
      ? `Auto · ${resolvedAuto === 'quiet' ? 'Quiet' : 'All'}`
      : (activeCurtainOption?.hint ?? '')

  const activeColKey =
    spec.kind === 'matrix' && spec.mode === 'card-grid'
      ? (spec.colKey ?? null)
      : spec.kind === 'graph' && spec.groupingMode?.kind === '2d-grid'
        ? spec.groupingMode.colKey
        : null
  const activeRowKey =
    spec.kind === 'matrix' && spec.mode === 'card-grid'
      ? (spec.rowKey ?? null)
      : spec.kind === 'graph' && spec.groupingMode?.kind === '2d-grid'
        ? spec.groupingMode.rowKey
        : null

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
        className="max-h-[82vh] w-84 gap-3 overflow-y-auto"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium tracking-wide text-muted uppercase">
              This View
            </span>
            <div className="flex items-center gap-1.5">
              {isDirty && (
                <Button
                  variant="ghost"
                  size="small"
                  className="h-6 border-border px-2 text-xs"
                  onClick={tidyView}
                >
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
              onValueChange={(kind) =>
                updateActiveViewSpec((prev) =>
                  convertViewSpec(prev, kind, document),
                )
              }
              className="grid grid-cols-5 gap-1"
              optionClassName={`${BORDERED_OPTION} h-11`}
            />
          )}

          {/* 1. Primary Group By (Uniform across every view) */}
          <ChoiceGroup
            label="Group By"
            options={PRIMARY_GROUP_OPTIONS.filter(
              (opt) => !isHomeGraph || opt.value !== 'relation-matrix',
            ).map((option) => ({
              ...option,
              disabled: option.value !== 'none' && entityTypes.length === 0,
            }))}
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
                      prev.kind === 'graph'
                        ? { ...prev, layout: checked ? 'cloud' : 'freeform' }
                        : prev,
                    )
                  }}
                />
                {!isCloudGraph && (
                  <Button
                    variant="ghost"
                    size="small"
                    disabled={selectedIds.length === 0}
                    className="h-7 border-border px-2 text-xs"
                    onClick={() =>
                      addManualFrame(
                        `Frame ${(grouping.frames?.length ?? 0) + 1}`,
                        selectedIds,
                      )
                    }
                  >
                    Frame Selection
                  </Button>
                )}
              </div>
              {grouping.frames && grouping.frames.length > 0 && (
                <div className="flex flex-col gap-1 border border-border p-2">
                  <span className="text-xs font-medium text-muted">Frames</span>
                  {grouping.frames.map((frame) => (
                    <div
                      key={frame.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate">
                        {frame.label}{' '}
                        <span className="text-muted tabular-nums">
                          · {frame.nodeIds.length}
                        </span>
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
              <Select
                options={entityTypeOptions}
                value={scopedEntityType}
                onValueChange={(nextType) => {
                  if (spec.kind === 'sheet') {
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'sheet'
                        ? {
                            ...prev,
                            config: changeSheetEntityType(
                              prev.config,
                              nextType,
                              document,
                            ),
                          }
                        : prev,
                    )
                  } else if (spec.kind === 'board' || spec.kind === 'timeline') {
                    const nextKey = pickDefaultAxisProperty(
                      document,
                      nextType,
                      spec.kind === 'timeline',
                    )
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'board' || prev.kind === 'timeline'
                        ? { ...prev, entityType: nextType, propertyKey: nextKey }
                        : prev,
                    )
                  } else if (spec.kind === 'matrix' && spec.mode === 'card-grid') {
                    updateActiveViewSpec((prev) =>
                      prev.kind === 'matrix' && prev.mode === 'card-grid'
                        ? createCardGrid(document, nextType)
                        : prev,
                    )
                  } else if (spec.kind === 'graph' && spec.groupingMode) {
                    if (spec.groupingMode.kind === 'property') {
                      const nextKey = pickDefaultAxisProperty(
                        document,
                        nextType,
                        Boolean(spec.groupingMode.isTimeline),
                      )
                      updateActiveViewSpec((prev) =>
                        prev.kind === 'graph' &&
                        prev.groupingMode?.kind === 'property'
                          ? {
                              ...prev,
                              groupingMode: {
                                ...prev.groupingMode,
                                entityType: nextType,
                                propertyKey: nextKey,
                              },
                            }
                          : prev,
                      )
                    } else {
                      const nextGrid = createCardGrid(document, nextType)
                      updateActiveViewSpec((prev) =>
                        prev.kind === 'graph' &&
                        prev.groupingMode?.kind === '2d-grid' &&
                        nextGrid.colKey &&
                        nextGrid.rowKey
                          ? {
                              ...prev,
                              groupingMode: {
                                kind: '2d-grid',
                                entityType: nextType,
                                colKey: nextGrid.colKey,
                                rowKey: nextGrid.rowKey,
                              },
                            }
                          : prev,
                      )
                    }
                  }
                }}
              />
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
                  placeholder={
                    propertyAxisOptions.length === 0
                      ? 'No Properties Available'
                      : 'Choose Property…'
                  }
                  onValueChange={(propertyKey) => {
                    updateActiveViewSpec((prev) => {
                      if (prev.kind === 'board' || prev.kind === 'timeline') {
                        return { ...prev, propertyKey }
                      }
                      if (
                        prev.kind === 'graph' &&
                        prev.groupingMode?.kind === 'property'
                      ) {
                        return {
                          ...prev,
                          groupingMode: { ...prev.groupingMode, propertyKey },
                        }
                      }
                      return prev
                    })
                  }}
                />
              </Field>
              <Switch
                label="Timeline Arcs & Ruler"
                checked={activeIsTimeline}
                onCheckedChange={(checked) => {
                  updateActiveViewSpec((prev) => {
                    if (prev.kind === 'board' && checked) {
                      return {
                        kind: 'timeline',
                        entityType: prev.entityType,
                        propertyKey: prev.propertyKey,
                      }
                    }
                    if (prev.kind === 'timeline' && !checked) {
                      return {
                        kind: 'board',
                        entityType: prev.entityType,
                        propertyKey: prev.propertyKey,
                      }
                    }
                    if (
                      prev.kind === 'graph' &&
                      prev.groupingMode?.kind === 'property'
                    ) {
                      return {
                        ...prev,
                        groupingMode: {
                          ...prev.groupingMode,
                          isTimeline: checked,
                        },
                      }
                    }
                    return prev
                  })
                }}
              />
            </div>
          )}

          {/* 2D Grid Controls */}
          {primaryGroupMode === '2d-grid' && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Columns">
                <Select
                  options={matrixDotOptions}
                  value={activeColKey}
                  disabled={matrixDotOptions.length === 0}
                  placeholder="Select…"
                  onValueChange={(colKey) =>
                    updateActiveViewSpec((prev) => {
                      if (prev.kind === 'matrix' && prev.mode === 'card-grid') {
                        return { ...prev, colKey }
                      }
                      if (
                        prev.kind === 'graph' &&
                        prev.groupingMode?.kind === '2d-grid'
                      ) {
                        return {
                          ...prev,
                          groupingMode: { ...prev.groupingMode, colKey },
                        }
                      }
                      return prev
                    })
                  }
                />
              </Field>
              <Field label="Rows">
                <Select
                  options={matrixDotOptions}
                  value={activeRowKey}
                  disabled={matrixDotOptions.length === 0}
                  placeholder="Select…"
                  onValueChange={(rowKey) =>
                    updateActiveViewSpec((prev) => {
                      if (prev.kind === 'matrix' && prev.mode === 'card-grid') {
                        return { ...prev, rowKey }
                      }
                      if (
                        prev.kind === 'graph' &&
                        prev.groupingMode?.kind === '2d-grid'
                      ) {
                        return {
                          ...prev,
                          groupingMode: { ...prev.groupingMode, rowKey },
                        }
                      }
                      return prev
                    })
                  }
                />
              </Field>
            </div>
          )}

          {/* Relation Matrix Controls */}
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

          {/* 2. Uniform Sub-Group By, Item Style, Sort By (Exposed on EVERY non-relation-matrix grouped view) */}
          {!isRelationMatrix && primaryGroupMode !== 'none' && (
            <div className="flex flex-col gap-2.5 border-t border-border pt-2.5">
              {primaryGroupMode !== '2d-grid' && (
                <Field label="Sub-Group By">
                  <Select
                    options={subGroupOptions}
                    value={activeSubGroupBy ?? NONE_OPTION}
                    onValueChange={(value) =>
                      setSubGroupBy(value === NONE_OPTION ? null : value)
                    }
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
                    setViewSort(
                      value === NONE_OPTION
                        ? null
                        : { key: value, dir: activeSort?.dir ?? 'asc' },
                    )
                  }
                />
              </Field>

              {activeSort && (
                <ChoiceGroup
                  label="Sort Direction"
                  options={SORT_DIR_OPTIONS}
                  value={activeSort.dir}
                  onValueChange={(dir) =>
                    setViewSort({ key: activeSort.key, dir })
                  }
                  className="grid grid-cols-2 gap-1"
                  optionClassName={BORDERED_OPTION}
                />
              )}
            </div>
          )}

          {/* Scope: Per-Entity-Type visibility & column overrides for All-Types Graph views */}
          {spec.kind === 'graph' &&
            !spec.groupingMode &&
            entityTypes.length > 0 && (
              <div className="flex flex-col gap-1 border-t border-border pt-2.5">
                <span className="font-medium">Entity Types</span>
                {entityTypes.map((entity) => {
                  const column = spec.columns?.[entity.type]
                  return (
                    <div
                      key={entity.type}
                      className="flex items-center justify-between gap-2"
                    >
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
                            {graphColumnSummary(entity, column, grouping)}
                          </span>
                        </PopoverTrigger>
                        <PopoverContent
                          side="left"
                          align="start"
                          title={entity.label}
                        >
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
