import type { Camera, FitInsets } from '../../canvas/camera'
import type { Rect, Size } from '../../geometry'
import { boundsOf, contains } from '../../graph/geometry'
import type { GroupSummary } from '../state/explore'

export const GROUP_RAIL_WIDTH = 160
const ALL_GROUPS_FIT_THRESHOLD = 0.85

export function getGroupFocusInsets(railOpen: boolean): FitInsets {
  return {
    left: railOpen ? GROUP_RAIL_WIDTH + 32 : 72,
    top: 76,
    right: 48,
    bottom: 72,
  }
}

function intersectionArea(a: Rect, b: Rect): number {
  const ix1 = Math.max(a.x, b.x)
  const iy1 = Math.max(a.y, b.y)
  const ix2 = Math.min(a.x + a.width, b.x + b.width)
  const iy2 = Math.min(a.y + a.height, b.y + b.height)
  if (ix2 <= ix1 || iy2 <= iy1) return 0
  return (ix2 - ix1) * (iy2 - iy1)
}

/**
 * Passive scroll-spy: returns the Group currently centered in the viewport, or
 * `null` (highlighting "All Groups") when virtually all groups fit on screen.
 */
export function findScrollSpyGroupId(
  groups: readonly Pick<GroupSummary, 'id' | 'rect'>[],
  camera: Camera,
  viewport: Size,
): string | null {
  if (groups.length < 2 || viewport.width <= 0 || viewport.height <= 0) {
    return null
  }
  const zoom = Math.max(camera.zoom, 0.01)
  const viewportWorld: Rect = {
    x: -camera.x / zoom,
    y: -camera.y / zoom,
    width: viewport.width / zoom,
    height: viewport.height / zoom,
  }

  const allBounds = boundsOf(groups.map((g) => g.rect))
  const totalArea = allBounds.width * allBounds.height
  if (
    totalArea > 0 &&
    intersectionArea(allBounds, viewportWorld) / totalArea >=
      ALL_GROUPS_FIT_THRESHOLD
  ) {
    return null
  }

  const center = {
    x: viewportWorld.x + viewportWorld.width / 2,
    y: viewportWorld.y + viewportWorld.height / 2,
  }
  const containing = groups.find((g) => contains(g.rect, center))
  if (containing) return containing.id

  let bestId: string | null = null
  let bestArea = 0
  for (const group of groups) {
    const area = intersectionArea(group.rect, viewportWorld)
    if (area > bestArea) {
      bestArea = area
      bestId = group.id
    }
  }
  return bestId
}
