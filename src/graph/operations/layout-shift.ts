import type { Point } from '../../geometry'
import type { LayoutType } from '../layouts'
import type { NodeNotFound, Operation } from '../operation'
import { arrange } from './arrange'
import { focusNode, restorePositions } from './focus'
import { setNodePositions } from './positions'

export { applyNodePositions, MIN_LAYOUT_MOVE, setNodePositions } from './positions'

export type LayoutShift =
  | { kind: 'arrange'; layout: LayoutType }
  | { kind: 'focus'; nodeId: string; scatterOthers?: boolean }
  | { kind: 'restore'; positions: ReadonlyMap<string, Point> }
  | { kind: 'positions'; positions: ReadonlyMap<string, Point> }

/** Unified entry point for all layout shift operations. */
export const shiftLayout = (shift: LayoutShift): Operation<NodeNotFound> => {
  switch (shift.kind) {
    case 'arrange':
      return arrange(shift.layout)
    case 'focus':
      return focusNode(shift.nodeId, { scatterOthers: shift.scatterOthers })
    case 'restore':
      return restorePositions(shift.positions)
    case 'positions':
      return setNodePositions(shift.positions)
  }
}
