import type { GroupItemStyle } from '../../graph/layouts/groups'
import type { Settings } from '../state/settings'

export function choices<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))
}

export const ITEM_STYLE_OPTIONS = choices<GroupItemStyle>({
  list: 'List',
  grid: 'Grid',
  table: 'Table',
  free: 'Free',
})

export const MAX_HOPS_OPTIONS = choices({ '1': '1 Hop', '2': '2 Hops' })

export const EDGE_SHAPE_OPTIONS = choices<Settings['edgeType']>({
  curve: 'Curved',
  organic: 'Organic',
  arc: 'Arc',
  straight: 'Straight',
  'smooth-step': 'Smooth Step',
  elbow: 'Elbow',
})

export const GRID_OPTIONS = choices<Settings['grid']>({ dots: 'Dots', lines: 'Lines', none: 'None' })
