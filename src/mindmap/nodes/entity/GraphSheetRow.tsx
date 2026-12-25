import { memo, useMemo, type ReactNode } from 'react'
import { cn } from '../../../components/ui/cn'
import type { EntityNodeData, EntityNodeType } from '../../../graph/model'
import {
  getTypePropertyStats,
  parsePropertyNumber,
  type RollupSpec,
} from '../../../graph/queries'
import { useExploreStore } from '../../state/explore'
import { useMindMapStore } from '../../state/store'
import { findPropertyValue } from './notes'
import { PropertyCellPopover } from './PropertyCellPopover'
import { SheetRollupCell } from './SheetRollupCell'
import type { SheetRowColumn } from './types'

export type GraphSheetRowProps = {
  nodeId: string
  entityType: EntityNodeType
  data: EntityNodeData
  columns?: readonly SheetRowColumn[]
  iconControl?: ReactNode
}

const EMPTY_ROLLUPS: readonly RollupSpec[] = []
const DEFAULT_NAME_WIDTH = 200
const DEFAULT_PROP_WIDTH = 132
const DEFAULT_OTHER_WIDTH = 180
const MAX_FALLBACK_PROMOTED = 3

/** Hairline-divided spreadsheet row for an entity node in Sheet mode. */
export const GraphSheetRow = memo(function GraphSheetRow({
  nodeId,
  entityType,
  data,
  columns,
  iconControl,
}: GraphSheetRowProps) {
  const store = useMindMapStore()
  const activeRollups = useExploreStore((state) =>
    state.activeMode?.kind === 'sheet' &&
    state.activeMode.entityType === entityType
      ? state.activeMode.rollups
      : EMPTY_ROLLUPS,
  )

  const resolvedColumns = useMemo<readonly SheetRowColumn[]>(() => {
    if (columns && columns.length > 0) return columns
    const stats = getTypePropertyStats(store.getState().graph.document, entityType)
    const promoted = stats.slice(0, MAX_FALLBACK_PROMOTED)
    const promotedSet = new Set(promoted.map((stat) => stat.key.toLowerCase()))
    const hasSparse =
      stats.length > MAX_FALLBACK_PROMOTED ||
      data.properties.some(
        (prop) =>
          prop.key.trim() &&
          prop.value.trim() &&
          !promotedSet.has(prop.key.trim().toLowerCase()),
      )

    const fallback: SheetRowColumn[] = [
      { key: '__label', label: 'Name', width: DEFAULT_NAME_WIDTH },
      ...promoted.map((stat) => ({
        key: stat.key,
        label: stat.key,
        width: DEFAULT_PROP_WIDTH,
      })),
    ]
    if (hasSparse) {
      fallback.push({
        key: '__other',
        label: 'Other',
        width: DEFAULT_OTHER_WIDTH,
        isOther: true,
      })
    }
    for (const spec of activeRollups) {
      fallback.push({
        key: spec.id,
        label: spec.label,
        width: DEFAULT_PROP_WIDTH,
        isRollup: true,
        rollupSpec: spec,
      })
    }
    return fallback
  }, [columns, store, entityType, data.properties, activeRollups])

  const promotedKeys = useMemo(() => {
    const set = new Set<string>()
    for (const col of resolvedColumns) {
      if (col.key === '__label' || col.isRollup || col.isOther) continue
      set.add(col.key.trim().toLowerCase())
    }
    return set
  }, [resolvedColumns])

  const otherTokens = useMemo(() => {
    const tokens: string[] = []
    for (const prop of data.properties) {
      const key = prop.key.trim()
      const value = prop.value.trim()
      if (!key || !value) continue
      if (promotedKeys.has(key.toLowerCase())) continue
      tokens.push(`${key}: ${value}`)
    }
    return tokens.join(' · ')
  }, [data.properties, promotedKeys])

  const existingKeys = useMemo(
    () => data.properties.map((prop) => prop.key).filter((k) => k.trim()),
    [data.properties],
  )

  return (
    <div className="flex items-center divide-x divide-border text-sm">
      {resolvedColumns.map((col, index) => {
        const isFirst = index === 0
        if (col.key === '__label') {
          return (
            <div
              key={col.key}
              style={isFirst ? undefined : { width: col.width }}
              className={cn(
                'flex h-9 items-center gap-1 pr-2.5',
                isFirst ? 'min-w-0 flex-1' : 'shrink-0',
                !iconControl && 'pl-2.5',
              )}
            >
              {iconControl}
              <span
                title={data.label || 'Untitled'}
                className={cn(
                  'min-w-0 flex-1 truncate text-base font-medium',
                  !data.label && 'font-normal text-muted',
                )}
              >
                {data.label || 'Untitled'}
              </span>
            </div>
          )
        }

        if (col.isRollup) {
          const spec =
            col.rollupSpec ??
            activeRollups.find((candidate) => candidate.id === col.key)
          if (spec) {
            return (
              <SheetRollupCell
                key={col.key}
                nodeId={nodeId}
                spec={spec}
                width={col.width}
              />
            )
          }
          return (
            <div
              key={col.key}
              style={{ width: col.width }}
              className="flex h-9 shrink-0 items-center justify-end bg-background px-2.5 text-right text-sm text-muted tabular-nums"
            >
              —
            </div>
          )
        }

        if (col.isOther) {
          return (
            <PropertyCellPopover
              key={col.key}
              nodeId={nodeId}
              entityType={entityType}
              mode="add"
              existingKeys={existingKeys}
              triggerAriaLabel="Add Property"
              triggerTitle={otherTokens || 'Add Property'}
              triggerStyle={{ width: col.width }}
              triggerClassName="flex h-9 shrink-0 items-center px-2.5 text-left text-xs text-muted transition-colors hover:bg-hover hover:text-foreground"
            >
              <span className="w-full truncate">{otherTokens || '—'}</span>
            </PropertyCellPopover>
          )
        }

        const rawValue = findPropertyValue(data.properties, col.key) ?? ''
        const hasValue = rawValue.trim().length > 0
        const isNumeric = hasValue && parsePropertyNumber(rawValue) !== null

        return (
          <PropertyCellPopover
            key={col.key}
            nodeId={nodeId}
            entityType={entityType}
            mode="edit"
            propertyKey={col.key}
            currentValue={rawValue}
            triggerAriaLabel={`Edit ${col.label}`}
            triggerTitle={hasValue ? `${col.label}: ${rawValue}` : `Set ${col.label}`}
            triggerStyle={{ width: col.width }}
            triggerClassName={cn(
              'flex h-9 shrink-0 items-center px-2.5 text-sm transition-colors hover:bg-hover',
              isNumeric
                ? 'justify-end text-right tabular-nums'
                : 'justify-start text-left',
            )}
          >
            <span
              className={cn(
                'block w-full truncate',
                hasValue ? 'text-foreground' : 'text-muted',
              )}
            >
              {hasValue ? rawValue : '—'}
            </span>
          </PropertyCellPopover>
        )
      })}
    </div>
  )
})
