import type { GroupItemStyle } from '../../graph/layouts/groups'
import type { Settings } from '../state/settings'

export const ITEM_STYLE_OPTIONS: readonly {
  value: GroupItemStyle
  label: string
}[] = [
  { value: 'list', label: 'List' },
  { value: 'grid', label: 'Grid' },
  { value: 'table', label: 'Table' },
  { value: 'free', label: 'Free' },
]

export const MAX_HOPS_OPTIONS: readonly { value: '1' | '2'; label: string }[] = [
  { value: '1', label: '1 Hop' },
  { value: '2', label: '2 Hops' },
]

export const EDGE_SHAPE_OPTIONS: readonly {
  value: Settings['edgeType']
  label: string
}[] = [
  { value: 'curve', label: 'Curved' },
  { value: 'organic', label: 'Organic' },
  { value: 'arc', label: 'Arc' },
  { value: 'straight', label: 'Straight' },
  { value: 'smooth-step', label: 'Smooth Step' },
  { value: 'elbow', label: 'Elbow' },
]

export const GRID_OPTIONS: readonly { value: Settings['grid']; label: string }[] = [
  { value: 'dots', label: 'Dots' },
  { value: 'lines', label: 'Lines' },
  { value: 'none', label: 'None' },
]
