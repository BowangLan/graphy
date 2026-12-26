import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react'
import type { CanvasHandle } from '../canvas/types'
import { boundsOf } from '../graph/geometry'
import { getNodeRect, type HeightOf } from '../graph/layout'
import type { NodeType } from '../graph/model'
import { DEFAULT_NODE_TYPE } from '../graph/node-types'
import * as ops from '../graph/operations'
import { GRAPH_PRESETS } from '../graph/presets'
import { getMultiHopNeighborhood } from '../graph/queries'
import { getSelectedNodeIds } from '../graph/state'
import { EmptyHint } from './EmptyHint'
import { EntityTypesSheet } from './entity-types/EntityTypesSheet'
import {
  ActiveModeStrip,
  CommandQueryDialog,
  getGroupFocusInsets,
  GroupRail,
  SelectionDock,
  SummonStrip,
} from './explore'
import type { Placement } from './hooks/use-explore-controller'
import { useLayoutShift } from './hooks/use-layout-shift'
import { MindMapCanvas } from './MindMapCanvas'
import { FullNotesDialog } from './nodes/entity/FullNotesDialog'
import { SpatialRadar } from './radar/SpatialRadar'
import { SettingsSheet } from './settings/SettingsSheet'
import { ShortcutsDialog } from './shortcuts/ShortcutsDialog'
import { playSound } from './sounds/player'
import { useMapSounds } from './sounds/use-map-sounds'
import {
  GRAPH_VIEW_ID,
  getActiveView,
  useExploreStore,
  type GroupSummary,
} from './state/explore'
import { useSettings } from './state/settings'
import { useEntityTypes, useMindMapStore } from './state/store'
import { ArrangeMenu } from './toolbar/ArrangeMenu'
import { DisplayPopover } from './toolbar/DisplayPopover'
import { EdgeLabelField } from './toolbar/EdgeLabelField'
import { FilterPopover } from './toolbar/FilterPopover'
import { HygieneButton } from './toolbar/HygieneButton'
import { LensesMenu } from './toolbar/LensesMenu'
import { NodeTypeBar } from './toolbar/NodeTypeBar'
import { PresetSelect } from './toolbar/PresetSelect'
import { SearchButton } from './toolbar/SearchButton'
import { ViewsBar } from './toolbar/ViewsBar'

type Props = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  initialPresetId?: string
}

/**
 * The canvas and the UI around it. Doesn't read nodes or the selection, so it
 * stays out of the way while they change.
 */
export function MindMapWorkspace({
  canvasRef,
  heightOf,
  initialPresetId,
}: Props) {
  const store = useMindMapStore()
  useMapSounds()
  const entityTypes = useEntityTypes()
  const placementRef = useRef<Placement | null>(null)
  const radarRepaintRef = useRef<(() => void) | null>(null)
  const railSyncRef = useRef<(() => void) | null>(null)
  const {
    loadDocument,
    showAll,
    previewArrange,
    applyArrangePreview,
    cancelArrangePreview,
  } = useLayoutShift({
    canvasRef,
    heightOf,
    placementRef,
  })
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isTypesOpen, setIsTypesOpen] = useState(false)
  const [presetId, setPresetId] = useState(
    initialPresetId ?? GRAPH_PRESETS[0].id,
  )
  const [chosenType, setChosenType] = useState<NodeType>(
    () => entityTypes[0]?.type ?? DEFAULT_NODE_TYPE,
  )

  // The chosen type can go away when presets or entity types change.
  const activeType: NodeType =
    chosenType === 'text' || entityTypes.some((e) => e.type === chosenType)
      ? chosenType
      : (entityTypes[0]?.type ?? DEFAULT_NODE_TYPE)

  const openHelp = useCallback(() => setIsHelpOpen(true), [])
  const openSettings = useCallback(() => setIsSettingsOpen(true), [])
  const openTypes = useCallback(() => setIsTypesOpen(true), [])

  const registerRadarRepaint = useCallback((fn: () => void) => {
    radarRepaintRef.current = fn
  }, [])

  const registerRailSync = useCallback((fn: () => void) => {
    railSyncRef.current = fn
  }, [])

  const repaintOverlays = useCallback(() => {
    radarRepaintRef.current?.()
    railSyncRef.current?.()
  }, [])

  const handleFocusGroup = useCallback(
    (group: GroupSummary) => {
      const railOpen = useExploreStore.getState().groupRailOpen
      canvasRef.current?.fitReadable(group.rect, {
        insets: getGroupFocusInsets(railOpen),
        minZoom: 0.6,
        maxZoom: 1,
      })
    },
    [canvasRef],
  )

  const handleFitAllGroups = useCallback(() => {
    const groups = useExploreStore.getState().stageGroups
    if (groups.length > 0) {
      canvasRef.current?.fit(boundsOf(groups.map((g) => g.rect)))
    } else {
      showAll()
    }
  }, [canvasRef, showAll])

  const revealNode = useCallback(
    (nodeId: string) => {
      // Callers often change what's shown first, so wait for its placement.
      requestAnimationFrame(() => {
        const placement = placementRef.current
        const node = placement?.byId.get(nodeId)
        if (node) {
          canvasRef.current?.reveal(
            getNodeRect(node, heightOf, placement?.widthOf),
          )
        }
      })
    },
    [canvasRef, heightOf],
  )

  const handleTrace = useCallback(
    (nodeId: string, direction: 'upstream' | 'downstream') => {
      const explore = useExploreStore.getState()
      explore.setUnfoldedNode(null)
      explore.setInspection({
        kind: 'ribbon',
        seedIds: [nodeId],
        mode: 'trace',
        direction,
        maxHops: Number.POSITIVE_INFINITY,
        directed: true,
        activePathIndex: 0,
        showAllPaths: true,
        extraNodeIds: new Set(),
        isUnrolled: false,
      })
    },
    [],
  )

  const handleFindPaths = useCallback((fromId: string, toId: string) => {
    const explore = useExploreStore.getState()
    explore.setUnfoldedNode(null)
    explore.setInspection({
      kind: 'ribbon',
      seedIds: [fromId, toId],
      mode: 'paths',
      direction: 'both',
      maxHops: 6,
      directed: false,
      activePathIndex: 0,
      showAllPaths: false,
      extraNodeIds: new Set(),
      isUnrolled: false,
    })
  }, [])

  const handleUnrollRibbon = useCallback(() => {
    const explore = useExploreStore.getState()
    if (explore.activeInspection?.kind === 'ribbon') {
      explore.setInspection((prev) =>
        prev?.kind === 'ribbon'
          ? { ...prev, isUnrolled: !prev.isUnrolled }
          : prev,
      )
      return
    }
    const sel = getSelectedNodeIds(store.getState().graph.selection)
    if (sel.length === 2) {
      explore.setUnfoldedNode(null)
      explore.setInspection({
        kind: 'ribbon',
        seedIds: [sel[0], sel[1]],
        mode: 'paths',
        direction: 'both',
        maxHops: 6,
        directed: false,
        activePathIndex: 0,
        showAllPaths: false,
        extraNodeIds: new Set(),
        isUnrolled: true,
      })
    }
  }, [store])

  const handleCompare = useCallback((nodeIds: readonly string[]) => {
    if (nodeIds.length < 2) return
    const explore = useExploreStore.getState()
    explore.setUnfoldedNode(null)
    explore.setInspection({
      kind: 'compare',
      nodeIds: nodeIds.slice(0, 5),
      depth: 1,
    })
  }, [])

  const handleExpandHops = useCallback(
    (
      seedIds: readonly string[],
      hops: 1 | 2 | 3,
      direction: 'in' | 'out' | 'both',
      verbs?: readonly string[],
    ) => {
      const { graph, run } = store.getState()
      const result = getMultiHopNeighborhood(
        graph.document,
        seedIds,
        hops,
        direction,
        verbs,
      )
      const ids = [...result.nodeIds]
      if (ids.length === 0) return
      run(ops.selectNodes(ids))
      requestAnimationFrame(() => {
        const placement = placementRef.current
        const rects = ids.flatMap((id) => {
          const node = placement?.byId.get(id)
          return node ? [getNodeRect(node, heightOf, placement?.widthOf)] : []
        })
        if (rects.length > 0) canvasRef.current?.reveal(boundsOf(rects))
      })
    },
    [store, canvasRef, heightOf],
  )

  const handleSelectView = useCallback(
    (viewId: string) => {
      const explore = useExploreStore.getState()
      if (explore.arrangePreview !== null) {
        cancelArrangePreview()
      }
      explore.selectView(viewId)

      // Travel with the selected node when returning to Graph (if visible).
      if (viewId === GRAPH_VIEW_ID) {
        const { document, selection } = store.getState().graph
        const selectedId = getSelectedNodeIds(selection).at(-1)
        if (selectedId) {
          const nextState = useExploreStore.getState()
          const targetView = getActiveView(nextState)
          const node = document.nodes.find((n) => n.id === selectedId)
          if (node && !targetView.filter.hiddenTypes.has(node.type)) {
            revealNode(selectedId)
          }
        }
      }
    },
    [cancelArrangePreview, store, revealNode],
  )

  const initialPresetRef = useRef(presetId)

  // Runs after the canvas has set up its camera.
  useLayoutEffect(() => {
    useExploreStore
      .getState()
      .initViewsForPreset(
        initialPresetRef.current,
        store.getState().graph.document,
      )
    showAll({ instant: true })
  }, [store, showAll])

  const loadPreset = useCallback(
    (nextPresetId: string) => {
      const preset = GRAPH_PRESETS.find((entry) => entry.id === nextPresetId)
      if (!preset) return
      playSound('preset')
      const document = preset.createDocument()
      setPresetId(nextPresetId)
      setChosenType(document.entityTypes?.[0]?.type ?? DEFAULT_NODE_TYPE)
      loadDocument(document, useSettings.getState().edgeType, nextPresetId)
    },
    [loadDocument],
  )

  return (
    <>
      <MindMapCanvas
        canvasRef={canvasRef}
        heightOf={heightOf}
        placementRef={placementRef}
        onPlacementChange={repaintOverlays}
        activeType={activeType}
        onOpenHelp={openHelp}
        onOpenSettings={openSettings}
        onOpenTypes={openTypes}
        onRevealNode={revealNode}
        onShowAll={showAll}
        onTrace={handleTrace}
        onFindPaths={handleFindPaths}
        onCompare={handleCompare}
        onUnrollRibbon={handleUnrollRibbon}
        onPreviewArrange={previewArrange}
        onApplyArrangePreview={applyArrangePreview}
        onCancelArrangePreview={cancelArrangePreview}
        onExpandHops={handleExpandHops}
        onCameraChange={repaintOverlays}
        onFocusGroup={handleFocusGroup}
        onFitAllGroups={handleFitAllGroups}
      />

      <div className="pointer-events-none fixed top-4 right-4 left-4 z-10 flex flex-wrap items-center justify-between gap-1.5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <PresetSelect value={presetId} onValueChange={loadPreset} />
          <ViewsBar onSelectView={handleSelectView} />
          <NodeTypeBar
            activeType={activeType}
            onActiveTypeChange={setChosenType}
            onOpenTypes={openTypes}
          />
          <ArrangeMenu onPreviewArrange={previewArrange} />
        </div>
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <FilterPopover />
          <LensesMenu />
          <DisplayPopover />
          <HygieneButton />
          <SearchButton />
          <EdgeLabelField />
        </div>
      </div>

      <ActiveModeStrip
        onToggleRibbonUnroll={handleUnrollRibbon}
        onApplyArrangePreview={applyArrangePreview}
        onCancelArrangePreview={cancelArrangePreview}
        onRevealNode={revealNode}
      />
      <SelectionDock
        onRevealNode={revealNode}
        onTrace={handleTrace}
        onFindPaths={handleFindPaths}
        onUnrollRibbon={handleUnrollRibbon}
        onCompare={handleCompare}
        onExpandHops={handleExpandHops}
      />
      <SummonStrip onCommitted={revealNode} />
      <CommandQueryDialog onRevealNode={revealNode} />
      <FullNotesDialog onJumpToNode={revealNode} />
      <div className="fixed bottom-4 left-4 z-10 flex flex-col items-start gap-2">
        <GroupRail
          canvasRef={canvasRef}
          onFocusGroup={handleFocusGroup}
          onFitAllGroups={handleFitAllGroups}
          onRegisterSync={registerRailSync}
        />
        <SpatialRadar
          embedded
          canvasRef={canvasRef}
          heightOf={heightOf}
          placementRef={placementRef}
          onRegisterRepaint={registerRadarRepaint}
        />
      </div>
      <EntityTypesSheet open={isTypesOpen} onOpenChange={setIsTypesOpen} />
      <ShortcutsDialog open={isHelpOpen} onOpenChange={setIsHelpOpen} />
      <SettingsSheet open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
      <EmptyHint />
    </>
  )
}
