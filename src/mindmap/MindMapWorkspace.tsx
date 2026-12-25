import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react'
import type { CanvasHandle } from '../canvas/types'
import type { HeightOf } from '../graph/layout'
import type { NodeType } from '../graph/model'
import { DEFAULT_NODE_TYPE } from '../graph/node-types'
import { GRAPH_PRESETS } from '../graph/presets'
import { EmptyHint } from './EmptyHint'
import { EntityTypesSheet } from './entity-types/EntityTypesSheet'
import { useLayoutShift, type FocusSnapshot } from './hooks/use-layout-shift'
import { MindMapCanvas } from './MindMapCanvas'
import { SettingsSheet } from './settings/SettingsSheet'
import { ShortcutsDialog } from './shortcuts/ShortcutsDialog'
import { useSettings } from './state/settings'
import { useEntityTypes } from './state/store'
import { EdgeLabelField } from './toolbar/EdgeLabelField'
import { LayoutMenu } from './toolbar/LayoutMenu'
import { NodeTypeBar } from './toolbar/NodeTypeBar'
import { PresetSelect } from './toolbar/PresetSelect'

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
  const entityTypes = useEntityTypes()
  const focusSnapshotRef = useRef<FocusSnapshot | null>(null)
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
        </div>
        <EdgeLabelField />
      </div>

      <EntityTypesSheet open={isTypesOpen} onOpenChange={setIsTypesOpen} />
      <ShortcutsDialog open={isHelpOpen} onOpenChange={setIsHelpOpen} />
      <SettingsSheet open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
      <EmptyHint />
    </>
  )
}
