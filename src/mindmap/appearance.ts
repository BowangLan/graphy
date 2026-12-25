import type { NodeAppearance, NodeColor } from './types'

/** Each has a matching --color-node-* token in index.css. */
export const NODE_COLORS = [
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
] as const

export const getColorValue = (color: NodeColor) => `var(--color-node-${color})`

/** The node's color as CSS, or undefined when it's uncolored. */
export function getNodeColor({ colorMode, color }: NodeAppearance) {
  return colorMode === 'none' ? undefined : getColorValue(color)
}
