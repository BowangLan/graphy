import type { NodeAppearance, NodeColor } from '../graph/model'

export const getColorValue = (color: NodeColor) => `var(--color-node-${color})`

/** The node's color as CSS, or undefined when it's uncolored. */
export function getNodeColor({ colorMode, color }: NodeAppearance) {
  return colorMode === 'none' ? undefined : getColorValue(color)
}
