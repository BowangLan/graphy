import { NODE_COLORS } from '../graph/model'
import { getColorValue } from './appearance'

/** Node colors as swatches for a ChoiceGroup. */
export const COLOR_OPTIONS = NODE_COLORS.map((color) => ({
  value: color,
  label: color[0].toUpperCase() + color.slice(1),
  content: (
    <span className="size-full" style={{ background: getColorValue(color) }} />
  ),
}))
