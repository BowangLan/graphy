import type { EntityTypeConfig } from '../../graph/model'
import type { GraphColumn } from '../state/explore'

export function graphColumnSummary(
  entity: EntityTypeConfig,
  column?: GraphColumn,
) {
  const group =
    column?.groupBy === undefined ? entity.defaultGroupBy : column.groupBy
  const view = { list: 'List', table: 'Table', grid: 'Grid' }[
    column?.view ?? 'list'
  ]
  return group ? `${view} · ${group}` : view
}
