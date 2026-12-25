/**
 * Transparent space around a node. Items are drawn clipped to their box, so
 * this leaves room for ports and the selection outline. It ignores the pointer.
 */
export const NODE_GUTTER = 12

/** A CSS offset for a fraction of the node's size. */
export const insideGutter = (fraction: number) =>
  `calc(${NODE_GUTTER}px + ${fraction} * (100% - ${NODE_GUTTER * 2}px))`
