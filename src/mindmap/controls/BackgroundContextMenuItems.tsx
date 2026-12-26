import { useMemo } from 'react'
import type { GridStyle } from '../../canvas/grid'
import {
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
} from '../../components/ui/menu'
import type { Point } from '../../geometry'
import type { LayoutType } from '../../graph/layouts'
import type { NodeType } from '../../graph/model'
import { getEntityTypeConfig } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { getTopologyLensMatches, type TopologyLensId } from '../../graph/queries'
import { getSelectedNodeIds } from '../../graph/state'
import { Icon } from '../../icons/Icon'
import { getNodeColor } from '../appearance/colors'
import { CURTAIN_OPTIONS, LENS_ITEMS } from '../explore/explore-helpers'
import type { AxisLaneDropTarget } from '../hooks/use-explore-controller'
import {
  GRAPH_VIEW_ID,
  useExploreStore,
  type CurtainMode,
} from '../state/explore'
import { useSettings } from '../state/settings'
import { useEntityTypes, useGraph, useRun } from '../state/store'
import { MOD_KEY } from './types'

const GRID_OPTIONS: readonly { value: GridStyle; label: string }[] = [
  { value: 'dots', label: 'Dots' },
  { value: 'lines', label: 'Lines' },
  { value: 'none', label: 'None' },
]

type Props = {
  worldPoint: Point
  axisLane: AxisLaneDropTarget | null
  activeType: NodeType
  visibleNodeIds: ReadonlySet<string> | null
  onAddNodeAt: (
    point: Point,
    type: NodeType,
    lane?: AxisLaneDropTarget | null,
  ) => void
  onShowAll: () => void
  onFitNodes: (nodeIds: readonly string[]) => void
  onResetZoom: () => void
  onPreviewArrange: (layout: LayoutType) => void
  onOpenTypes: () => void
  onOpenHelp: () => void
  onOpenSettings: () => void
}

/** Empty canvas Level 2 context menu items. */
export function BackgroundContextMenuItems({
  worldPoint,
  axisLane,
  activeType,
  visibleNodeIds,
  onAddNodeAt,
  onShowAll,
  onFitNodes,
  onResetZoom,
  onPreviewArrange,
  onOpenTypes,
  onOpenHelp,
  onOpenSettings,
}: Props) {
  const run = useRun()
  const document = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)
  const entityTypes = useEntityTypes()

  const grid = useSettings((settings) => settings.grid)
  const snapToGrid = useSettings((settings) => settings.snapToGrid)

  const activeViewId = useExploreStore((state) => state.activeViewId)
  const activeInspection = useExploreStore((state) => state.activeInspection)
  const activeLens = useExploreStore((state) => state.activeLens)
  const curtainMode = useExploreStore((state) => state.curtainMode)
  const radarMode = useExploreStore((state) => state.radarMode)
  const hiddenTypesSize = useExploreStore((state) => state.hiddenTypes.size)
  const hiddenEdgeLabelsSize = useExploreStore(
    (state) => state.hiddenEdgeLabels.size,
  )
  const workingSetSize = useExploreStore((state) => state.workingSetIds.size)
  const pulledProxyCount = useExploreStore(
    (state) => state.pulledProxyIds.length,
  )
  const openCommand = useExploreStore((state) => state.openCommand)
  const setActiveLens = useExploreStore((state) => state.setActiveLens)
  const setCurtainMode = useExploreStore((state) => state.setCurtainMode)
  const setRadarMode = useExploreStore((state) => state.setRadarMode)
  const setHygieneOpen = useExploreStore((state) => state.setHygieneOpen)
  const resetActiveViewFilters = useExploreStore(
    (state) => state.resetActiveViewFilters,
  )
  const clearInspection = useExploreStore((state) => state.clearInspection)
  const clearWorkingSet = useExploreStore((state) => state.clearWorkingSet)
  const clearProxies = useExploreStore((state) => state.clearProxies)

  const lensCounts = useMemo(() => {
    const map = new Map<TopologyLensId, number>()
    for (const item of LENS_ITEMS) {
      map.set(item.id, getTopologyLensMatches(document, item.id).nodeIds.size)
    }
    return map
  }, [document])

  const selectedNodeIds = getSelectedNodeIds(selection)
  const hasNodes = document.nodes.length > 0
  const canArrange =
    activeViewId === GRAPH_VIEW_ID && activeInspection === null
  const isHygieneActive = activeInspection?.kind === 'corral'
  const hasActiveStateToReset =
    hiddenTypesSize > 0 ||
    hiddenEdgeLabelsSize > 0 ||
    activeLens !== null ||
    activeInspection !== null ||
    workingSetSize > 0 ||
    pulledProxyCount > 0

  const primaryType = axisLane ? axisLane.entityType : activeType
  const primaryLabel =
    primaryType === 'text'
      ? 'Text Note'
      : (getEntityTypeConfig(entityTypes, primaryType)?.label ?? 'Node')
  const addHereLabel =
    axisLane && axisLane.value !== null
      ? `Add ${primaryLabel} in ${axisLane.value}`
      : `Add ${primaryLabel} Here`

  const handleSelectAll = () => {
    if (visibleNodeIds) {
      run(ops.selectNodes([...visibleNodeIds]))
    } else {
      run(ops.selectAll())
    }
  }

  const handleResetAll = () => {
    resetActiveViewFilters()
    setActiveLens(null)
    clearInspection()
    clearWorkingSet()
    clearProxies()
  }

  return (
    <>
      <MenuItem onClick={() => onAddNodeAt(worldPoint, primaryType, axisLane)}>
        {addHereLabel}
      </MenuItem>

      {entityTypes.length > 0 && (
        <MenuSub>
          <MenuSubTrigger>Add Node Here</MenuSubTrigger>
          <MenuContent
            side="right"
            align="start"
            sideOffset={2}
            className="min-w-48"
          >
            <MenuItem onClick={() => onAddNodeAt(worldPoint, 'text')}>
              <span className="flex items-center gap-2">
                <span className="text-muted">
                  <Icon name="text" />
                </span>
                <span>Text Note</span>
              </span>
            </MenuItem>
            <MenuSeparator />
            {entityTypes.map((entity) => (
              <MenuItem
                key={entity.type}
                onClick={() => onAddNodeAt(worldPoint, entity.type)}
              >
                <span className="flex items-center gap-2">
                  <span
                    style={{
                      color: getNodeColor({
                        color: entity.color,
                        colorMode: entity.colorMode,
                      }),
                    }}
                  >
                    <Icon name={entity.icon} />
                  </span>
                  <span className="truncate">{entity.label}</span>
                </span>
              </MenuItem>
            ))}
            <MenuSeparator />
            <MenuItem onClick={onOpenTypes}>Manage Entity Types…</MenuItem>
          </MenuContent>
        </MenuSub>
      )}

      <MenuItem
        shortcut={`${MOD_KEY}⇧N`}
        onClick={() => openCommand('capture')}
      >
        Quick Capture…
      </MenuItem>

      <MenuSeparator />

      <MenuItem shortcut={`${MOD_KEY}K`} onClick={() => openCommand('search')}>
        Search & Query Graph…
      </MenuItem>

      {(document.edges.length > 0 || entityTypes.length > 0) && (
        <MenuSub>
          <MenuSubTrigger>Topology Lenses</MenuSubTrigger>
          <MenuContent
            side="right"
            align="start"
            sideOffset={2}
            className="min-w-52"
          >
            <MenuRadioGroup
              value={activeLens ?? ''}
              onValueChange={(value) => {
                const next = value as TopologyLensId
                setActiveLens(activeLens === next ? null : next)
              }}
            >
              {LENS_ITEMS.map((item) => (
                <MenuRadioItem key={item.id} value={item.id}>
                  <span className="flex items-center justify-between gap-3">
                    <span>{item.label}</span>
                    <span className="text-xs text-muted tabular-nums">
                      {lensCounts.get(item.id) ?? 0}
                    </span>
                  </span>
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
            <MenuSeparator />
            <MenuItem
              disabled={activeLens === null}
              onClick={() => setActiveLens(null)}
            >
              Turn Off Lens
            </MenuItem>
          </MenuContent>
        </MenuSub>
      )}

      <MenuItem onClick={() => setHygieneOpen(!isHygieneActive)}>
        {isHygieneActive ? 'Close Graph Hygiene' : 'Graph Hygiene'}
      </MenuItem>

      <MenuSeparator />

      <MenuItem
        disabled={!hasNodes}
        shortcut={`${MOD_KEY}A`}
        onClick={handleSelectAll}
      >
        Select All Nodes
      </MenuItem>
      {selection !== null && (
        <MenuItem shortcut="Esc" onClick={() => run(ops.select(null))}>
          Clear Selection
        </MenuItem>
      )}
      <MenuItem disabled={!hasNodes} onClick={onShowAll}>
        Fit Graph to View
      </MenuItem>
      {selectedNodeIds.length > 0 && (
        <MenuItem onClick={() => onFitNodes(selectedNodeIds)}>
          Zoom to Selection
        </MenuItem>
      )}
      <MenuItem shortcut={`${MOD_KEY}0`} onClick={onResetZoom}>
        Reset Zoom to 100%
      </MenuItem>

      <MenuSeparator />

      {canArrange && (
        <MenuSub>
          <MenuSubTrigger>Arrange Layout</MenuSubTrigger>
          <MenuContent
            side="right"
            align="start"
            sideOffset={2}
            className="min-w-44"
          >
            <MenuItem
              disabled={!hasNodes}
              onClick={() => onPreviewArrange('cloud')}
            >
              Cloud
            </MenuItem>
            <MenuItem
              disabled={!hasNodes || entityTypes.length === 0}
              onClick={() => onPreviewArrange('columns')}
            >
              Columns by Type
            </MenuItem>
          </MenuContent>
        </MenuSub>
      )}

      <MenuSub>
        <MenuSubTrigger>Edge Visibility</MenuSubTrigger>
        <MenuContent
          side="right"
          align="start"
          sideOffset={2}
          className="min-w-40"
        >
          <MenuRadioGroup
            value={curtainMode}
            onValueChange={(value) => setCurtainMode(value as CurtainMode)}
          >
            {CURTAIN_OPTIONS.map((option) => (
              <MenuRadioItem key={option.value} value={option.value}>
                {option.label}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuContent>
      </MenuSub>

      <MenuSub>
        <MenuSubTrigger>Grid Style</MenuSubTrigger>
        <MenuContent
          side="right"
          align="start"
          sideOffset={2}
          className="min-w-36"
        >
          <MenuRadioGroup
            value={grid}
            onValueChange={(value) =>
              useSettings.setState({ grid: value as GridStyle })
            }
          >
            {GRID_OPTIONS.map((option) => (
              <MenuRadioItem key={option.value} value={option.value}>
                {option.label}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuContent>
      </MenuSub>

      <MenuCheckboxItem
        checked={snapToGrid}
        onCheckedChange={(checked) =>
          useSettings.setState({ snapToGrid: checked })
        }
      >
        Snap to Grid
      </MenuCheckboxItem>

      <MenuItem
        shortcut="M"
        onClick={() => setRadarMode(radarMode === 'open' ? 'closed' : 'open')}
      >
        {radarMode === 'open'
          ? 'Hide Structural Radar'
          : 'Show Structural Radar'}
      </MenuItem>

      {hasActiveStateToReset && (
        <MenuItem onClick={handleResetAll}>Reset Filters & Lenses</MenuItem>
      )}

      <MenuSeparator />

      <MenuItem onClick={onOpenTypes}>Entity Types…</MenuItem>
      <MenuItem shortcut="?" onClick={onOpenHelp}>
        Keyboard Shortcuts…
      </MenuItem>
      <MenuItem shortcut={`${MOD_KEY},`} onClick={onOpenSettings}>
        Settings…
      </MenuItem>
    </>
  )
}
