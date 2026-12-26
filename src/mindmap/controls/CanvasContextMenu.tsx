import { memo, useEffect, useMemo } from 'react'
import { Menu, MenuContent } from '../../components/ui/menu'
import type { Point } from '../../geometry'
import type { LayoutType } from '../../graph/layouts'
import type { NodeType } from '../../graph/model'
import type { AxisLaneDropTarget } from '../hooks/use-explore-controller'
import { useReturnFocus } from '../hooks/use-return-focus'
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
  onAddNodeAt: (
    point: Point,
    type: NodeType,
    lane?: AxisLaneDropTarget | null,
  ) => void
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
  activeType,
  visibleNodeIds,
  isFreeform,
  onAddNodeAt,
  onAddChild,
  onAddSibling,
  onAddParent,
  onRevealNode,
  onFitNodes,
  onShowAll,
  onResetZoom,
  onTrace,
  onFindPaths,
  onUnrollRibbon,
  onCompare,
  onExpandHops,
  onConnectPair,
  onEditEdgeLabel,
  onJumpToNode,
  onDismissProxy,
  onPreviewArrange,
  onApplyArrangePreview,
  onCancelArrangePreview,
  onOpenTypes,
  onOpenHelp,
  onOpenSettings,
}: CanvasContextMenuProps) {
  const isOpen = state !== null
  const finalFocus = useReturnFocus(isOpen)

  // Close if the user scrolls/zooms the canvas or resizes the window while open.
  useEffect(() => {
    if (!isOpen) return
    const handleDismiss = () => onClose()
    window.addEventListener('wheel', handleDismiss, { passive: true })
    window.addEventListener('resize', handleDismiss)
    return () => {
      window.removeEventListener('wheel', handleDismiss)
      window.removeEventListener('resize', handleDismiss)
    }
  }, [isOpen, onClose])

  const virtualAnchor = useMemo(() => {
    if (!state) return null
    const { x, y, width, height } = state.anchorRect
    return {
      getBoundingClientRect: () => DOMRect.fromRect({ x, y, width, height }),
    }
  }, [state])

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
        {target.kind === 'node' && (
          <NodeContextMenuItems
            nodeId={target.nodeId}
            onAddChild={onAddChild}
            onAddSibling={onAddSibling}
            onAddParent={onAddParent}
            onFitNodes={onFitNodes}
            onTrace={onTrace}
            onExpandHops={onExpandHops}
            onOpenTypes={onOpenTypes}
          />
        )}

        {target.kind === 'multi-node' && (
          <MultiNodeContextMenuItems
            nodeIds={target.nodeIds}
            clickedNodeId={target.clickedNodeId}
            isFreeform={isFreeform}
            anchorPoint={anchorPoint}
            onFitNodes={onFitNodes}
            onFindPaths={onFindPaths}
            onUnrollRibbon={onUnrollRibbon}
            onCompare={onCompare}
            onExpandHops={onExpandHops}
            onConnectPair={onConnectPair}
            onOpenTypes={onOpenTypes}
          />
        )}

        {target.kind === 'proxy' && (
          <ProxyContextMenuItems
            realNodeId={target.realNodeId}
            onJumpToNode={onJumpToNode}
            onDismissProxy={onDismissProxy}
            onTrace={onTrace}
          />
        )}

        {target.kind === 'edge' && (
          <EdgeContextMenuItems
            edgeId={target.edgeId}
            anchorPoint={anchorPoint}
            onEditLabel={onEditEdgeLabel}
            onRevealNode={onRevealNode}
            onFitNodes={onFitNodes}
          />
        )}

        {target.kind === 'canvas' && (
          <BackgroundContextMenuItems
            worldPoint={target.worldPoint}
            axisLane={target.axisLane}
            activeType={activeType}
            visibleNodeIds={visibleNodeIds}
            onAddNodeAt={onAddNodeAt}
            onShowAll={onShowAll}
            onFitNodes={onFitNodes}
            onResetZoom={onResetZoom}
            onPreviewArrange={onPreviewArrange}
            onOpenTypes={onOpenTypes}
            onOpenHelp={onOpenHelp}
            onOpenSettings={onOpenSettings}
          />
        )}

        {target.kind === 'arrange-preview' && (
          <ArrangePreviewContextMenuItems
            onApplyArrangePreview={onApplyArrangePreview}
            onCancelArrangePreview={onCancelArrangePreview}
            onPreviewArrange={onPreviewArrange}
          />
        )}
      </MenuContent>
    </Menu>
  )
})
