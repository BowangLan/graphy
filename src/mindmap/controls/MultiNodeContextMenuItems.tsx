import {
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
} from '../../components/ui/menu'
import { isEntityNodeType } from '../../graph/model'
import { getEntityTypeConfig } from '../../graph/node-types'
import * as ops from '../../graph/operations'
import { getEntityTypeLabel } from '../explore/explore-helpers'
import { useExploreStore } from '../state/explore'
import { useEntityTypes, useGraph, useRun } from '../state/store'
import { AppearanceSubmenu } from './AppearanceSubmenu'
import { ChangeTypeSubmenu } from './ChangeTypeSubmenu'
import {
  copyToClipboard,
  formatNodesAsMarkdown,
  getNodeTitle,
} from './copy'
import { DEL_KEY, MOD_KEY } from './types'

type Props = {
  nodeIds: readonly string[]
  clickedNodeId: string
  /** Whether nodes stay where the user puts them, so they can be aligned. */
  isFreeform: boolean
  anchorPoint: { x: number; y: number }
  onFitNodes: (nodeIds: readonly string[]) => void
  onFindPaths: (fromId: string, toId: string) => void
  onUnrollRibbon: () => void
  onCompare: (nodeIds: readonly string[]) => void
  onExpandHops: (
    seedIds: readonly string[],
    hops: 1 | 2 | 3,
    direction: 'in' | 'out' | 'both',
  ) => void
  onConnectPair: (
    fromNodeId: string,
    toNodeId: string,
    anchorPoint: { x: number; y: number },
  ) => void
  onOpenTypes: () => void
}

/** Multi-node Level 2 context menu items when 2+ nodes are selected. */
export function MultiNodeContextMenuItems({
  nodeIds,
  clickedNodeId,
  isFreeform,
  anchorPoint,
  onFitNodes,
  onFindPaths,
  onUnrollRibbon,
  onCompare,
  onExpandHops,
  onConnectPair,
  onOpenTypes,
}: Props) {
  const run = useRun()
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()

  const workingSetIds = useExploreStore((state) => state.workingSetIds)
  const togglePinNodes = useExploreStore((state) => state.togglePinNodes)
  const openOrSelectSheetView = useExploreStore(
    (state) => state.openOrSelectSheetView,
  )

  const idSet = new Set(nodeIds)
  const selectedNodes = document.nodes.filter((node) => idSet.has(node.id))
  if (selectedNodes.length < 2) return null

  const count = selectedNodes.length
  const primaryNode =
    selectedNodes.find((node) => node.id === clickedNodeId) ?? selectedNodes[0]
  const sharedType = selectedNodes.every((n) => n.type === primaryNode.type)
    ? primaryNode.type
    : null
  const sharedEntityType =
    sharedType && isEntityNodeType(sharedType) ? sharedType : null
  const sharedTypeLabel = sharedEntityType
    ? getEntityTypeLabel(document, sharedEntityType)
    : null
  const allPinned = selectedNodes.every((n) => workingSetIds.has(n.id))

  const existingPairEdge =
    count === 2
      ? document.edges.find(
          (edge) =>
            (edge.from.nodeId === nodeIds[0] && edge.to.nodeId === nodeIds[1]) ||
            (edge.from.nodeId === nodeIds[1] && edge.to.nodeId === nodeIds[0]),
        )
      : undefined

  const incidentEdgeCount = document.edges.filter(
    (edge) => idSet.has(edge.from.nodeId) || idSet.has(edge.to.nodeId),
  ).length

  return (
    <MenuGroup>
      <MenuGroupLabel className="tabular-nums">
        {count} Nodes Selected
      </MenuGroupLabel>

      {count === 2 && (
        <>
          <MenuItem onClick={() => onFindPaths(nodeIds[0], nodeIds[1])}>
            Find Paths
          </MenuItem>
          <MenuItem shortcut="U" onClick={onUnrollRibbon}>
            Unroll Path Ribbon
          </MenuItem>
          {existingPairEdge ? (
            <MenuItem
              onClick={() => run(ops.reverseEdge(existingPairEdge.id))}
            >
              Reverse Shared Edge
            </MenuItem>
          ) : (
            <MenuItem
              onClick={() =>
                onConnectPair(nodeIds[0], nodeIds[1], anchorPoint)
              }
            >
              Connect Nodes…
            </MenuItem>
          )}
        </>
      )}

      {count >= 2 && count <= 5 && (
        <MenuItem shortcut="M" onClick={() => onCompare(nodeIds)}>
          Compare Selected
        </MenuItem>
      )}

      {count <= 5 && <MenuSeparator />}

      <MenuSub>
        <MenuSubTrigger>Expand Neighbors</MenuSubTrigger>
        <MenuContent
          side="right"
          align="start"
          sideOffset={2}
          className="min-w-44"
        >
          <MenuItem
            shortcut="["
            onClick={() => onExpandHops(nodeIds, 1, 'in')}
          >
            Incoming (+1 Hop)
          </MenuItem>
          <MenuItem
            shortcut="]"
            onClick={() => onExpandHops(nodeIds, 1, 'out')}
          >
            Outgoing (+1 Hop)
          </MenuItem>
          <MenuItem onClick={() => onExpandHops(nodeIds, 1, 'both')}>
            Both Directions (+1 Hop)
          </MenuItem>
          <MenuItem onClick={() => onExpandHops(nodeIds, 2, 'both')}>
            Within 2 Hops
          </MenuItem>
        </MenuContent>
      </MenuSub>

      <MenuItem shortcut="P" onClick={() => togglePinNodes(nodeIds)}>
        {allPinned ? 'Unpin All From Working Set' : 'Pin All to Working Set'}
      </MenuItem>

      {sharedEntityType && sharedTypeLabel && (
        <MenuItem
          shortcut="T"
          onClick={() =>
            openOrSelectSheetView(
              sharedEntityType,
              sharedTypeLabel,
              getEntityTypeConfig(entityTypes, sharedEntityType)
                ?.defaultGroupBy,
            )
          }
        >
          Open {sharedTypeLabel} Table
        </MenuItem>
      )}

      <MenuSeparator />

      <MenuSub>
        <MenuSubTrigger disabled={!isFreeform}>Align</MenuSubTrigger>
        <MenuContent
          side="right"
          align="start"
          sideOffset={2}
          className="min-w-40"
        >
          <MenuItem onClick={() => run(ops.alignNodes(nodeIds, 'left'))}>
            Align Left
          </MenuItem>
          <MenuItem onClick={() => run(ops.alignNodes(nodeIds, 'center'))}>
            Align Center
          </MenuItem>
          <MenuItem onClick={() => run(ops.alignNodes(nodeIds, 'right'))}>
            Align Right
          </MenuItem>
          <MenuSeparator />
          <MenuItem onClick={() => run(ops.alignNodes(nodeIds, 'top'))}>
            Align Top
          </MenuItem>
          <MenuItem onClick={() => run(ops.alignNodes(nodeIds, 'middle'))}>
            Align Middle
          </MenuItem>
          <MenuItem onClick={() => run(ops.alignNodes(nodeIds, 'bottom'))}>
            Align Bottom
          </MenuItem>
        </MenuContent>
      </MenuSub>

      <MenuSub>
        <MenuSubTrigger disabled={!isFreeform || count < 3}>Distribute</MenuSubTrigger>
        <MenuContent
          side="right"
          align="start"
          sideOffset={2}
          className="min-w-44"
        >
          <MenuItem
            disabled={count < 3}
            onClick={() => run(ops.distributeNodes(nodeIds, 'horizontal'))}
          >
            Distribute Horizontally
          </MenuItem>
          <MenuItem
            disabled={count < 3}
            onClick={() => run(ops.distributeNodes(nodeIds, 'vertical'))}
          >
            Distribute Vertically
          </MenuItem>
        </MenuContent>
      </MenuSub>

      <ChangeTypeSubmenu
        currentType={sharedType}
        entityTypes={entityTypes}
        onSelectType={(nextType) =>
          run(ops.setNodeType(primaryNode.id, nextType))
        }
        onOpenTypes={onOpenTypes}
      />

      <AppearanceSubmenu
        appearance={primaryNode.appearance}
        onChange={(change) => run(ops.setAppearance(primaryNode.id, change))}
      />

      <MenuItem
        shortcut={`${MOD_KEY}D`}
        onClick={() => run(ops.duplicateNodes(nodeIds))}
      >
        Duplicate {count} Nodes
      </MenuItem>

      <MenuSub>
        <MenuSubTrigger>Copy</MenuSubTrigger>
        <MenuContent
          side="right"
          align="start"
          sideOffset={2}
          className="min-w-44"
        >
          <MenuItem
            onClick={() =>
              void copyToClipboard(
                selectedNodes.map(getNodeTitle).join('\n'),
              )
            }
          >
            Copy Labels
          </MenuItem>
          <MenuItem
            onClick={() =>
              void copyToClipboard(formatNodesAsMarkdown(selectedNodes))
            }
          >
            Copy as Markdown
          </MenuItem>
        </MenuContent>
      </MenuSub>

      <MenuItem onClick={() => onFitNodes(nodeIds)}>Zoom to Selection</MenuItem>

      <MenuSeparator />

      <MenuItem
        disabled={incidentEdgeCount === 0}
        onClick={() => run(ops.disconnectNodes(nodeIds))}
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
        onClick={() => run(ops.deleteNodes(nodeIds))}
      >
        Delete {count} Nodes
      </MenuItem>
    </MenuGroup>
  )
}
