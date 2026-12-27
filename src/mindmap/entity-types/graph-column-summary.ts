import type { EntityTypeConfig } from '../../graph/model'
import {
  resolveGraphColumn,
  type GraphColumn,
  type ViewGroupingState,
} from '../state/explore'

export function graphColumnSummary(
  entity: EntityTypeConfig,
  column: GraphColumn | undefined,
  grouping: ViewGroupingState,
) {
  const { view, groupBy } = resolveGraphColumn(entity, column, grouping)
  const label = { list: 'List', grid: 'Grid', table: 'Table', free: 'Free' }[
    view
  ]
  return groupBy ? `${label} · ${groupBy}` : label
}
