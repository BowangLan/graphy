import {
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
} from '../../components/ui/menu'
import { isEntityNode } from '../../graph/model'
import { getEntityTypeConfig } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { getConnectedComponent } from '../../graph/queries'
import { getFocusedNodeId } from '../../graph/state'
import { getEntityTypeLabel } from '../explore/explore-helpers'
import { useExploreStore } from '../state/explore'
import { useSettings } from '../state/settings'
import { useEntityTypes, useGraph, useRun } from '../state/store'
import { AppearanceSubmenu } from './AppearanceSubmenu'
import { ChangeTypeSubmenu } from './ChangeTypeSubmenu'
import { copyToClipboard, formatNodeAsMarkdown, getNodeTitle } from './copy'
import { DEL_KEY, MOD_KEY } from './types'

type Props = {
  nodeId: string
  onAddChild: (nodeId: string) => void
  onAddSibling: (nodeId: string) => void
  onAddParent: (nodeId: string) => void
  onFitNodes: (nodeIds: readonly string[]) => void
  onTrace: (nodeId: string, direction: 'upstream' | 'downstream') => void
  onExpandHops: (
    seedIds: readonly string[],
    hops: 1 | 2 | 3,
    direction: 'in' | 'out' | 'both',
  ) => void
  onOpenTypes: () => void
}

/** Single-node Level 2 context menu items (used by right-click and the Level 1 More button). */
export function NodeContextMenuItems({
  nodeId,
  onAddChild,
  onAddSibling,
  onAddParent,
  onFitNodes,
  onTrace,
  onExpandHops,
  onOpenTypes,
}: Props) {
  const run = useRun()
  const document = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)
  const entityTypes = useEntityTypes()

  const focusBehavior = useSettings((settings) => settings.focusBehavior)
  const activeMode = useExploreStore((state) => state.activeMode)
  const unfoldedNodeId = useExploreStore((state) => state.unfoldedNodeId)
  const isPinned = useExploreStore((state) => state.workingSetIds.has(nodeId))
  const toggleUnfoldedNode = useExploreStore(
    (state) => state.toggleUnfoldedNode,
  )
  const setFullNotesNode = useExploreStore((state) => state.setFullNotesNode)
  const openSummon = useExploreStore((state) => state.openSummon)
  const togglePinNodes = useExploreStore((state) => state.togglePinNodes)
  const openOrSelectSheetView = useExploreStore(
    (state) => state.openOrSelectSheetView,
  )
  const toggleHiddenType = useExploreStore((state) => state.toggleHiddenType)
  const clearInspection = useExploreStore((state) => state.clearInspection)

  const node = document.nodes.find((candidate) => candidate.id === nodeId)
  if (!node) return null

  const isEntity = isEntityNode(node)
  const entityConfig = isEntity
    ? getEntityTypeConfig(entityTypes, node.type)
    : undefined
  const typeLabel = isEntity ? getEntityTypeLabel(document, node.type) : 'Text'
  const isUnfolded = unfoldedNodeId === nodeId
  const hasNotes = isEntity && Boolean(node.data.notes?.trim())
  const isLayoutFocused =
    getFocusedNodeId(selection, focusBehavior === 'relayout') === nodeId
  const canToggleFocus =
    focusBehavior === 'highlight' &&
    activeMode === null &&
    unfoldedNodeId === null
  const canGrowSpatially =
    activeMode === null ||
    activeMode.kind === 'gravity' ||
    activeMode.kind === 'ribbon'
  const incidentEdgeCount = document.edges.filter(
    (edge) => edge.from.nodeId === nodeId || edge.to.nodeId === nodeId,
  ).length
  const canRemoveFromCompare =
    activeMode?.kind === 'compare' &&
    activeMode.nodeIds.includes(nodeId) &&
    activeMode.nodeIds.length > 2

  const handleToggleFocus = () => {
    run(ops.selectNodes([nodeId]))
    run(ops.toggleFocus())
  }

  const handleSelectComponent = () => {
    const result = getConnectedComponent(document, nodeId)
    const ids = [...result.nodeIds]
    if (ids.length === 0) return
    run(ops.selectNodes(ids))
    onFitNodes(ids)
  }

  const handleSelectSameType = () => {
    const ids = document.nodes
      .filter((candidate) => candidate.type === node.type)
      .map((candidate) => candidate.id)
    if (ids.length === 0) return
    run(ops.selectNodes(ids))
  }

  const handleToggleUnfold = () => {
    if (activeMode?.kind === 'compare') clearInspection()
    toggleUnfoldedNode(nodeId)
  }

  const handleRemoveFromCompare = () => {
    if (activeMode?.kind !== 'compare') return
    useExploreStore.getState().setInspection({
      ...activeMode,
      nodeIds: activeMode.nodeIds.filter((id) => id !== nodeId),
    })
  }

  return (
    <>
      <MenuItem
        shortcut={!isEntity ? 'Space' : undefined}
        onClick={() => run(ops.edit(nodeId))}
      >
        Edit
      </MenuItem>
      {isEntity && (
        <MenuItem shortcut="Space" onClick={handleToggleUnfold}>
          {isUnfolded ? 'Fold Card' : 'Unfold Card'}
        </MenuItem>
      )}
      {isEntity && (
        <MenuItem onClick={() => setFullNotesNode(nodeId)}>
          {hasNotes ? 'Edit Notes' : 'Add Notes'}
        </MenuItem>
      )}
      {canRemoveFromCompare && (
        <MenuItem onClick={handleRemoveFromCompare}>
          Remove From Compare
        </MenuItem>
      )}
      {canGrowSpatially && (
        <>
          <MenuItem shortcut="Tab" onClick={() => onAddChild(nodeId)}>
            Add Child
          </MenuItem>
          <MenuItem shortcut="Enter" onClick={() => onAddSibling(nodeId)}>
            Add Sibling
          </MenuItem>
          <MenuItem onClick={() => onAddParent(nodeId)}>Add Parent</MenuItem>
        </>
      )}
      <MenuItem
        shortcut="C"
        onClick={() =>
          openSummon({ sourceId: nodeId, portId: 'right', direction: 'out' })
        }
      >
        Connect…
      </MenuItem>

      <MenuSeparator />

      <MenuSub>
        <MenuSubTrigger>Expand Neighbors</MenuSubTrigger>
        <MenuContent
          side="right"
          align="start"
          sideOffset={2}
          className="min-w-48"
        >
          <MenuItem
            shortcut="["
            onClick={() => onExpandHops([nodeId], 1, 'in')}
          >
            Incoming (+1 Hop)
          </MenuItem>
          <MenuItem
            shortcut="]"
            onClick={() => onExpandHops([nodeId], 1, 'out')}
          >
            Outgoing (+1 Hop)
          </MenuItem>
          <MenuItem onClick={() => onExpandHops([nodeId], 1, 'both')}>
            Both Directions (+1 Hop)
          </MenuItem>
          <MenuItem onClick={() => onExpandHops([nodeId], 2, 'both')}>
            Within 2 Hops
          </MenuItem>
          <MenuItem onClick={() => onExpandHops([nodeId], 3, 'both')}>
            Within 3 Hops
          </MenuItem>
          <MenuSeparator />
          <MenuItem onClick={handleSelectComponent}>
            Select Connected Component
          </MenuItem>
        </MenuContent>
      </MenuSub>

      <MenuItem onClick={() => onTrace(nodeId, 'upstream')}>
        Trace Upstream
      </MenuItem>
      <MenuItem onClick={() => onTrace(nodeId, 'downstream')}>
        Trace Downstream
      </MenuItem>
      {canToggleFocus && (
        <MenuItem shortcut={`${MOD_KEY}↵`} onClick={handleToggleFocus}>
          {isLayoutFocused ? 'Exit Focus Layout' : 'Focus Layout'}
        </MenuItem>
      )}
      {isEntity && (
        <MenuItem
          shortcut="T"
          onClick={() =>
            openOrSelectSheetView(
              node.type,
              typeLabel,
              entityConfig?.defaultGroupBy,
            )
          }
        >
          Open {typeLabel} Table
        </MenuItem>
      )}
      <MenuItem shortcut="P" onClick={() => togglePinNodes([nodeId])}>
        {isPinned ? 'Unpin From Working Set' : 'Pin to Working Set'}
      </MenuItem>

      <MenuSeparator />

      <MenuItem
        shortcut={`${MOD_KEY}D`}
        onClick={() => run(ops.duplicateNodes([nodeId]))}
      >
        Duplicate
      </MenuItem>

      <ChangeTypeSubmenu
        currentType={node.type}
        entityTypes={entityTypes}
        onSelectType={(nextType) => run(ops.setNodeType(nodeId, nextType))}
        onOpenTypes={onOpenTypes}
      />

      <AppearanceSubmenu
        appearance={node.appearance}
        onChange={(change) => run(ops.setAppearance(nodeId, change))}
      />

      {isEntity ? (
        <MenuSub>
          <MenuSubTrigger>Copy</MenuSubTrigger>
          <MenuContent
            side="right"
            align="start"
            sideOffset={2}
            className="min-w-44"
          >
            <MenuItem onClick={() => void copyToClipboard(getNodeTitle(node))}>
              Copy Label
            </MenuItem>
            <MenuItem
              onClick={() => void copyToClipboard(`[[${getNodeTitle(node)}]]`)}
            >
              Copy Wiki Link
            </MenuItem>
            <MenuItem
              onClick={() => void copyToClipboard(formatNodeAsMarkdown(node))}
            >
              Copy as Markdown
            </MenuItem>
          </MenuContent>
        </MenuSub>
      ) : (
        <MenuItem onClick={() => void copyToClipboard(node.data.text)}>
          Copy Text
        </MenuItem>
      )}

      <MenuItem onClick={() => onFitNodes([nodeId])}>Zoom to Node</MenuItem>

      {isEntity && (
        <>
          <MenuSeparator />
          <MenuItem onClick={handleSelectSameType}>
            Select All {typeLabel} Nodes
          </MenuItem>
          <MenuItem
            onClick={() => {
              toggleHiddenType(node.type)
              run(ops.select(null))
            }}
          >
            Hide {typeLabel} Nodes
          </MenuItem>
        </>
      )}

      <MenuSeparator />

      <MenuItem
        disabled={incidentEdgeCount === 0}
        onClick={() => run(ops.disconnectNodes([nodeId]))}
      >
        <span className="flex items-center justify-between gap-3">
          <span>Disconnect Edges</span>
          {incidentEdgeCount > 0 && (
            <span className="text-xs text-muted tabular-nums">
              {incidentEdgeCount}
            </span>
          )}
        </span>
      </MenuItem>
      <MenuItem
        variant="danger"
        shortcut={DEL_KEY}
        onClick={() => run(ops.deleteNodes([nodeId]))}
      >
        Delete Node
      </MenuItem>
    </>
  )
}
