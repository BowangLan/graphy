import type { Point, Size } from '../../geometry'

/**
 * Takes the nodes' sizes grouped by type, and returns a top-left corner for
 * each, in the same shape. Only relative positions matter: the result is moved
 * to where the map already is.
 */
export type Layout = (groups: readonly (readonly Size[])[]) => Point[][]
