import type { LayoutType } from '../layouts'
import type { Operation } from '../operation'
import type { Positions } from '../placement'
import { arrange } from './arrange'
import { setNodePositions } from './positions'

export { applyNodePositions, MIN_LAYOUT_MOVE, setNodePositions } from './positions'

/**
 * Changes to the positions stored in the map. Views, focus and inspections
 * never use these: they show nodes elsewhere with a placement instead.
 */
export type LayoutShift =
  | { kind: 'arrange'; layout: LayoutType }
  /** Where the user dropped nodes. */
  | { kind: 'positions'; positions: Positions }

/** Unified entry point for all layout shift operations. */
export const shiftLayout = (shift: LayoutShift): Operation =>
  shift.kind === 'arrange'
    ? arrange(shift.layout)
    : setNodePositions(shift.positions)
