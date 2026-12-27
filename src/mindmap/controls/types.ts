import type { Point, Rect, Size } from '../../geometry'
import type { AxisLaneDropTarget } from '../hooks/use-explore-controller'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)

export const MOD_KEY = isMac ? '⌘' : 'Ctrl'
export const DEL_KEY = isMac ? '⌫' : 'Del'

export type ContextMenuTarget =
  | { kind: 'node'; nodeId: string }
  | { kind: 'multi-node'; nodeIds: readonly string[]; clickedNodeId: string }
  | { kind: 'proxy'; realNodeId: string }
  | { kind: 'edge'; edgeId: string }
  | { kind: 'canvas'; worldPoint: Point; axisLane: AxisLaneDropTarget | null }
  | { kind: 'arrange-preview' }

export type ContextMenuState = {
  target: ContextMenuTarget
  /** Viewport client point (or trigger button rect when opened from the action bar). */
  anchorRect: { x: number; y: number; width: number; height: number }
  /** Opened from the floating action bar's More Actions button for this node. */
  fromActionBarNodeId?: string
}

export type ActionBarPlacement = {
  x: number
  y: number
  placement: 'above' | 'below'
  visible: boolean
}

const EDGE_MARGIN = 16
const BAR_GAP = 10

/**
 * Computes screen-space placement for the floating node action bar.
 * Anchors centered above the node, flips below if near top chrome, and hides
 * if the node is off-screen or would collide with the bottom dock.
 */
export function computeActionBarPlacement(params: {
  nodeRect: Rect
  barSize: Size
  viewport: Size
  safeTop: number
  safeBottom: number
}): ActionBarPlacement {
  const { nodeRect, barSize, viewport, safeTop, safeBottom } = params

  // Hide when the node itself is completely outside the viewport.
  if (
    nodeRect.x + nodeRect.width < 0 ||
    nodeRect.x > viewport.width ||
    nodeRect.y + nodeRect.height < 0 ||
    nodeRect.y > viewport.height
  ) {
    return { x: 0, y: 0, placement: 'above', visible: false }
  }

  const preferredX = nodeRect.x + nodeRect.width / 2 - barSize.width / 2
  const maxX = Math.max(EDGE_MARGIN, viewport.width - barSize.width - EDGE_MARGIN)
  const x = Math.round(Math.min(maxX, Math.max(EDGE_MARGIN, preferredX)))

  const aboveY = nodeRect.y - BAR_GAP - barSize.height
  if (aboveY >= safeTop) {
    return { x, y: Math.round(aboveY), placement: 'above', visible: true }
  }

  const belowY = nodeRect.y + nodeRect.height + BAR_GAP
  const maxBottomY = viewport.height - safeBottom - barSize.height
  if (belowY <= maxBottomY) {
    return { x, y: Math.round(belowY), placement: 'below', visible: true }
  }

  // If the node is taller than the viewport, clamp near the top safe edge.
  const clampedY = Math.max(safeTop, Math.min(maxBottomY, aboveY))
  return { x, y: Math.round(clampedY), placement: 'above', visible: true }
}

export type SelectionActions = {
  onRevealNode: (id: string) => void
  onTrace: (nodeId: string, direction: 'upstream' | 'downstream') => void
  onFindPaths: (fromId: string, toId: string) => void
  onUnrollRibbon: () => void
  onCompare: (nodeIds: readonly string[]) => void
  onExpandHops: (
    seedIds: readonly string[],
    hops: 1 | 2 | 3,
    direction: 'in' | 'out' | 'both',
    verbs?: readonly string[],
  ) => void
}
