import type { CanvasContextMenuProps } from './CanvasContextMenu'
import { GRID_OPTIONS } from './options'
import { Submenu, RadioSubmenu } from './Submenu'
import { LensMenuItems } from './LensMenuItems'
import { MenuCheckboxItem, MenuItem, MenuSeparator } from '../../components/ui/menu'
import type { Point } from '../../geometry'
import { getEntityTypeConfig } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { getSelectedNodeIds } from '../../graph/state'
import { Icon } from '../../icons/Icon'
import { EntityMenuLabel } from './ChangeTypeSubmenu'
import { CURTAIN_OPTIONS } from '../explore/explore-helpers'
import type { AxisLaneDropTarget } from '../hooks/use-explore-controller'
import { GRAPH_VIEW_ID, useExploreStore } from '../state/explore'
import { useSettings } from '../state/settings'
import { useEntityTypes, useGraph, useRun } from '../state/store'
import { MOD_KEY } from './types'

type Props = Pick<
  CanvasContextMenuProps,
  | 'activeType'
  | 'visibleNodeIds'
  | 'onAddNodeAt'
  | 'onShowAll'
  | 'onFitNodes'
  | 'onResetZoom'
  | 'onPreviewArrange'
  | 'onOpenTypes'
  | 'onOpenHelp'
  | 'onOpenSettings'
> & {
  worldPoint: Point
  axisLane: AxisLaneDropTarget | null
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
  const hiddenEdgeLabelsSize = useExploreStore((state) => state.hiddenEdgeLabels.size)
  const workingSetSize = useExploreStore((state) => state.workingSetIds.size)
  const pulledProxyCount = useExploreStore((state) => state.pulledProxyIds.length)
  const {
    openCommand,
    setActiveLens,
    setCurtainMode,
    setRadarMode,
    setHygieneOpen,
    resetActiveViewFilters,
    clearInspection,
    clearWorkingSet,
    clearProxies,
  } = useExploreStore.getState()

  const selectedNodeIds = getSelectedNodeIds(selection)
  const hasNodes = document.nodes.length > 0
  const canArrange = activeViewId === GRAPH_VIEW_ID && activeInspection === null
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
    primaryType === 'text' ? 'Text Note' : (getEntityTypeConfig(entityTypes, primaryType)?.label ?? 'Node')
  const addHereLabel =
    axisLane && axisLane.value !== null ? `Add ${primaryLabel} in ${axisLane.value}` : `Add ${primaryLabel} Here`

  const handleSelectAll = () => run(ops.selectAll(visibleNodeIds))

  const handleResetAll = () => {
    resetActiveViewFilters()
    setActiveLens(null)
    clearInspection()
    clearWorkingSet()
    clearProxies()
  }

  return (
    <>
      <MenuItem onClick={() => onAddNodeAt(worldPoint, primaryType, axisLane)}>{addHereLabel}</MenuItem>

      {entityTypes.length > 0 && (
        <Submenu label="Add Node Here" className="min-w-48">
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
            <MenuItem key={entity.type} onClick={() => onAddNodeAt(worldPoint, entity.type)}>
              <EntityMenuLabel entity={entity} />
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuItem onClick={onOpenTypes}>Manage Entity Types…</MenuItem>
        </Submenu>
      )}

      <MenuItem shortcut={`${MOD_KEY}⇧N`} onClick={() => openCommand('capture')}>
        Quick Capture…
      </MenuItem>

      <MenuSeparator />

      <MenuItem shortcut={`${MOD_KEY}K`} onClick={() => openCommand('search')}>
        Search & Query Graph…
      </MenuItem>

      {(document.edges.length > 0 || entityTypes.length > 0) && (
        <Submenu label="Topology Lenses" className="min-w-52">
          <LensMenuItems />
        </Submenu>
      )}

      <MenuItem onClick={() => setHygieneOpen(!isHygieneActive)}>
        {isHygieneActive ? 'Close Graph Hygiene' : 'Graph Hygiene'}
      </MenuItem>

      <MenuSeparator />

      <MenuItem disabled={!hasNodes} shortcut={`${MOD_KEY}A`} onClick={handleSelectAll}>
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
        <MenuItem onClick={() => onFitNodes(selectedNodeIds)}>Zoom to Selection</MenuItem>
      )}
      <MenuItem shortcut={`${MOD_KEY}0`} onClick={onResetZoom}>
        Reset Zoom to 100%
      </MenuItem>

      <MenuSeparator />

      {canArrange && (
        <Submenu label="Arrange Layout">
          <MenuItem disabled={!hasNodes} onClick={() => onPreviewArrange('cloud')}>
            Cloud
          </MenuItem>
          <MenuItem disabled={!hasNodes || entityTypes.length === 0} onClick={() => onPreviewArrange('columns')}>
            Columns by Type
          </MenuItem>
        </Submenu>
      )}

      <RadioSubmenu
        label="Edge Visibility"
        className="min-w-40"
        options={CURTAIN_OPTIONS}
        value={curtainMode}
        onValueChange={setCurtainMode}
      />
      <RadioSubmenu
        label="Grid Style"
        className="min-w-36"
        options={GRID_OPTIONS}
        value={grid}
        onValueChange={(grid) => useSettings.setState({ grid })}
      />

      <MenuCheckboxItem
        checked={snapToGrid}
        onCheckedChange={(checked) => useSettings.setState({ snapToGrid: checked })}
      >
        Snap to Grid
      </MenuCheckboxItem>

      <MenuItem shortcut="M" onClick={() => setRadarMode(radarMode === 'open' ? 'closed' : 'open')}>
        {radarMode === 'open' ? 'Hide Structural Radar' : 'Show Structural Radar'}
      </MenuItem>

      {hasActiveStateToReset && <MenuItem onClick={handleResetAll}>Reset Filters & Lenses</MenuItem>}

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
