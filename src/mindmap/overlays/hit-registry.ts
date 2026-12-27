import type { Point, Rect } from '../../geometry'
import { contains } from '../../graph/geometry'
import type { EntityNodeType } from '../../graph/model'

export type WorldHitTarget =
  | { kind: 'group-drag'; groupId: string; rect: Rect }
  | { kind: 'group-menu'; groupId: string; rect: Rect }
  | { kind: 'group-tidy'; groupId: string; rect: Rect }
  | {
      kind: 'group-sort'
      groupId: string
      entityType?: EntityNodeType
      key: string
      isRollup?: boolean
      rollupId?: string
      rect: Rect
    }
  | { kind: 'edit-entity-type'; entityType: EntityNodeType; rect: Rect }
  | { kind: 'sheet-toggle'; entityType: EntityNodeType; rect: Rect }
  | {
      kind: 'sheet-sort'
      entityType: EntityNodeType
      key: string
      isRollup?: boolean
      rollupId?: string
      rect: Rect
    }
  | {
      kind: 'sheet-action'
      entityType: EntityNodeType
      action: 'rollup' | 'group' | 'align' | 'filter'
      rect: Rect
    }
  | {
      kind: 'pivot-cell'
      rowKey: string
      colKey: string
      rowNodeId?: string
      colNodeId?: string
      isEmpty: boolean
      rect: Rect
    }
  | {
      kind: 'corral-rescue'
      fromId: string
      toId: string
      verb: string
      rect: Rect
    }
  | { kind: 'ribbon-expand'; nodeId: string; rect: Rect }

export type ScreenHitTarget =
  | {
      kind: 'portal-chip'
      nodeId: string
      anchorId: string
      verb: string
      label: string
      rect: Rect
    }
  | {
      kind: 'bearing-tick'
      nodeId: string
      label: string
      category: 'match' | 'pinned' | 'hygiene'
      rect: Rect
    }

export type HitRegistry = {
  clearWorld: () => void
  addWorld: (target: WorldHitTarget) => void
  findWorldAt: (point: Point) => WorldHitTarget | null
  clearScreen: () => void
  addScreen: (target: ScreenHitTarget) => void
  findScreenAt: (point: Point) => ScreenHitTarget | null
}

/** Last-added (topmost) matching target wins. */
function topmost<T extends { rect: Rect }>(targets: T[], point: Point) {
  for (let i = targets.length - 1; i >= 0; i--) {
    if (contains(targets[i].rect, point)) return targets[i]
  }
  return null
}

export function createHitRegistry(): HitRegistry {
  const worldTargets: WorldHitTarget[] = []
  const screenTargets: ScreenHitTarget[] = []

  return {
    clearWorld() {
      worldTargets.length = 0
    },
    addWorld: (target) => worldTargets.push(target),
    findWorldAt: (point) => topmost(worldTargets, point),
    clearScreen() {
      screenTargets.length = 0
    },
    addScreen: (target) => screenTargets.push(target),
    findScreenAt: (point) => topmost(screenTargets, point),
  }
}
