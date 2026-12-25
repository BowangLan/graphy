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
  SelectionDock,
  SummonStrip,
} from './explore'
import { useLayoutShift, type FocusSnapshot } from './hooks/use-layout-shift'
import { MindMapCanvas } from './MindMapCanvas'
import { FullNotesDialog } from './nodes/entity/FullNotesDialog'
import { SpatialRadar } from './radar/SpatialRadar'
import { SettingsSheet } from './settings/SettingsSheet'
import { ShortcutsDialog } from './shortcuts/ShortcutsDialog'
import { useExploreStore } from './state/explore'
import { useSettings } from './state/settings'
import { useEntityTypes, useMindMapStore } from './state/store'
import { EdgeLabelField } from './toolbar/EdgeLabelField'
import { EdgesControl } from './toolbar/EdgesControl'
import { HygieneButton } from './toolbar/HygieneButton'
import { LayoutMenu } from './toolbar/LayoutMenu'
import { LensesMenu } from './toolbar/LensesMenu'
import { NodeTypeBar } from './toolbar/NodeTypeBar'
import { PresetSelect } from './toolbar/PresetSelect'
import { RelationsPopover } from './toolbar/RelationsPopover'
import { SearchButton } from './toolbar/SearchButton'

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
  const entityTypes = useEntityTypes()
  const focusSnapshotRef = useRef<FocusSnapshot | null>(null)
  const radarRepaintRef = useRef<(() => void) | null>(null)
  const { loadDocument, showAll } = useLayoutShift({
    canvasRef,
    heightOf,
    focusSnapshotRef,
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

  const handleCameraChange = useCallback(() => {
    radarRepaintRef.current?.()
  }, [])

  const revealNode = useCallback(
    (nodeId: string) => {
      const node = store
        .getState()
        .graph.document.nodes.find((candidate) => candidate.id === nodeId)
      if (node) canvasRef.current?.reveal(getNodeRect(node, heightOf))
    },
    [store, canvasRef, heightOf],
  )

  const handleTrace = useCallback(
    (nodeId: string, direction: 'upstream' | 'downstream') => {
      const explore = useExploreStore.getState()
      explore.setUnfoldedNode(null)
      explore.setActiveMode({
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
    explore.setActiveMode({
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
    if (explore.activeMode?.kind === 'ribbon') {
      explore.setActiveMode((prev) =>
        prev?.kind === 'ribbon'
          ? { ...prev, isUnrolled: !prev.isUnrolled }
          : prev,
      )
      return
    }
    const sel = getSelectedNodeIds(store.getState().graph.selection)
    if (sel.length === 2) {
      explore.setUnfoldedNode(null)
      explore.setActiveMode({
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
    explore.setActiveMode({
      kind: 'compare',
      nodeIds: nodeIds.slice(0, 5),
      depth: 1,
      hideUnrelated: false,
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
      const rects = graph.document.nodes
        .filter((node) => result.nodeIds.has(node.id))
        .map((node) => getNodeRect(node, heightOf))
      if (rects.length > 0) {
        canvasRef.current?.reveal(boundsOf(rects))
      }
    },
    [store, canvasRef, heightOf],
  )

  // Runs after the canvas has set up its camera.
  useLayoutEffect(() => showAll({ instant: true }), [showAll])

  const loadPreset = useCallback(
    (nextPresetId: string) => {
      const preset = GRAPH_PRESETS.find((entry) => entry.id === nextPresetId)
      if (!preset) return
      const document = preset.createDocument()
      setPresetId(nextPresetId)
      setChosenType(document.entityTypes?.[0]?.type ?? DEFAULT_NODE_TYPE)
      loadDocument(document, useSettings.getState().edgeType)
    },
    [loadDocument],
  )

  return (
    <>
      <MindMapCanvas
        canvasRef={canvasRef}
        heightOf={heightOf}
        focusSnapshotRef={focusSnapshotRef}
        activeType={activeType}
        onOpenHelp={openHelp}
        onOpenSettings={openSettings}
        onRevealNode={revealNode}
        onCompare={handleCompare}
        onUnrollRibbon={handleUnrollRibbon}
        onExpandHops={handleExpandHops}
        onCameraChange={handleCameraChange}
      />

      <div className="pointer-events-none fixed top-4 right-4 left-4 z-10 flex flex-wrap items-center justify-between gap-1.5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <PresetSelect value={presetId} onValueChange={loadPreset} />
          <NodeTypeBar
            activeType={activeType}
            onActiveTypeChange={setChosenType}
            onOpenTypes={openTypes}
          />
          <LayoutMenu
            canvasRef={canvasRef}
            heightOf={heightOf}
            focusSnapshotRef={focusSnapshotRef}
          />
          <EdgesControl />
          <RelationsPopover />
          <LensesMenu />
        </div>
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <HygieneButton />
          <SearchButton />
          <EdgeLabelField />
        </div>
      </div>

      <ActiveModeStrip onToggleRibbonUnroll={handleUnrollRibbon} />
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
      <SpatialRadar
        canvasRef={canvasRef}
        heightOf={heightOf}
        onRegisterRepaint={registerRadarRepaint}
      />
      <EntityTypesSheet open={isTypesOpen} onOpenChange={setIsTypesOpen} />
      <ShortcutsDialog open={isHelpOpen} onOpenChange={setIsHelpOpen} />
      <SettingsSheet open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
      <EmptyHint />
    </>
  )
}
