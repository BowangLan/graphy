import type { EntityTypeConfig } from '../../graph/model'
import type { GraphColumn } from '../state/explore'

export function graphColumnSummary(
  entity: EntityTypeConfig,
  column?: GraphColumn,
) {
  const group =
    column?.groupBy === undefined ? entity.defaultGroupBy : column.groupBy
  const view = { list: 'List', grid: 'Grid', table: 'Table', free: 'Free' }[
    column?.view ?? 'list'
  ]
  return group ? `${view} · ${group}` : view
}
