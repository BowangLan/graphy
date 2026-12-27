import { memo } from 'react'
import { Menu, MenuContent } from '../../components/ui/menu'
import type { Point } from '../../geometry'
import type { LayoutType } from '../../graph/layouts'
import type { NodeType } from '../../graph/model'
import type { AxisLaneDropTarget } from '../hooks/use-explore-controller'
import { useMenuAnchor } from '../hooks/use-menu-anchor'
import { ArrangePreviewContextMenuItems } from './ArrangePreviewContextMenuItems'
import { BackgroundContextMenuItems } from './BackgroundContextMenuItems'
import { EdgeContextMenuItems } from './EdgeContextMenuItems'
import { MultiNodeContextMenuItems } from './MultiNodeContextMenuItems'
import { NodeContextMenuItems } from './NodeContextMenuItems'
import { ProxyContextMenuItems } from './ProxyContextMenuItems'
import type { ContextMenuState } from './types'

export type CanvasContextMenuProps = {
  state: ContextMenuState | null
  onClose: () => void
  activeType: NodeType
  visibleNodeIds: ReadonlySet<string> | null
  /** Whether nodes stay where the user puts them. */
  isFreeform: boolean
  onAddNodeAt: (point: Point, type: NodeType, lane?: AxisLaneDropTarget | null) => void
  onAddChild: (nodeId: string) => void
  onAddSibling: (nodeId: string) => void
  onAddParent: (nodeId: string) => void
  onRevealNode: (nodeId: string) => void
  onFitNodes: (nodeIds: readonly string[]) => void
  onShowAll: () => void
  onResetZoom: () => void
  onTrace: (nodeId: string, direction: 'upstream' | 'downstream') => void
  onFindPaths: (fromId: string, toId: string) => void
  onUnrollRibbon: () => void
  onCompare: (nodeIds: readonly string[]) => void
  onExpandHops: (seedIds: readonly string[], hops: 1 | 2 | 3, direction: 'in' | 'out' | 'both') => void
  onConnectPair: (fromNodeId: string, toNodeId: string, anchorPoint: { x: number; y: number }) => void
  onEditEdgeLabel: (edgeId: string, anchorPoint: { x: number; y: number }) => void
  onJumpToNode: (nodeId: string) => void
  onDismissProxy: (nodeId: string) => void
  onPreviewArrange: (layout: LayoutType) => void
  onApplyArrangePreview: () => void
  onCancelArrangePreview: () => void
  onOpenTypes: () => void
  onOpenHelp: () => void
  onOpenSettings: () => void
}

/**
 * Level 2 context menu shell for nodes, multi-selections, edges, proxy cards,
 * arrange previews, and empty canvas space.
 */
export const CanvasContextMenu = memo(function CanvasContextMenu({
  state,
  onClose,
  ...actions
}: CanvasContextMenuProps) {
  const { finalFocus, virtualAnchor } = useMenuAnchor(state?.anchorRect, onClose)
  if (!state || !virtualAnchor) return null

  const { target, anchorRect, fromActionBarNodeId } = state
  const anchorPoint = { x: anchorRect.x, y: anchorRect.y }
  const sideOffset = fromActionBarNodeId ? 4 : 2

  return (
    <Menu
      open
      modal={false}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <MenuContent
        anchor={virtualAnchor}
        side="bottom"
        align="start"
        sideOffset={sideOffset}
        finalFocus={finalFocus}
        className="min-w-52"
      >
        {target.kind === 'node' && <NodeContextMenuItems {...actions} nodeId={target.nodeId} />}
        {target.kind === 'multi-node' && (
          <MultiNodeContextMenuItems
            {...actions}
            nodeIds={target.nodeIds}
            clickedNodeId={target.clickedNodeId}
            anchorPoint={anchorPoint}
          />
        )}
        {target.kind === 'proxy' && <ProxyContextMenuItems {...actions} realNodeId={target.realNodeId} />}
        {target.kind === 'edge' && (
          <EdgeContextMenuItems
            {...actions}
            edgeId={target.edgeId}
            anchorPoint={anchorPoint}
            onEditLabel={actions.onEditEdgeLabel}
          />
        )}
        {target.kind === 'canvas' && (
          <BackgroundContextMenuItems {...actions} worldPoint={target.worldPoint} axisLane={target.axisLane} />
        )}
        {target.kind === 'arrange-preview' && <ArrangePreviewContextMenuItems {...actions} />}
      </MenuContent>
    </Menu>
  )
})
