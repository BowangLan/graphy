import type { NodeAppearance, NodeColor } from '../../graph/model'

export const getColorValue = (color: NodeColor) => `var(--color-node-${color})`

/** A node's or entity type's color as CSS, or undefined when it's uncolored. */
export function getNodeColor({
  colorMode,
  color,
}: Pick<NodeAppearance, 'colorMode' | 'color'>) {
  return colorMode === 'none' ? undefined : getColorValue(color)
}
