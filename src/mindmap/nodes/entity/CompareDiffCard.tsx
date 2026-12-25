import { memo, useMemo, type ReactNode } from 'react'
import { cn } from '../../../components/ui/cn'
import {
  isEntityNode,
  type EntityNodeData,
  type EntityNodeType,
} from '../../../graph/model'
import { getEntityProperty, parsePropertyNumber } from '../../../graph/queries'
import { useExploreStore } from '../../state/explore'
import { useMindMapStore } from '../../state/store'
import { EntityTypeLabel } from './EntityTypeLabel'
import { findPropertyValue } from './notes'
import { PropertyCellPopover } from './PropertyCellPopover'
import type { CompareDiffKey } from './types'

export type CompareDiffCardProps = {
  nodeId: string
  entityType: EntityNodeType
  typeLabel: string
  data: EntityNodeData
  compareKeys?: readonly CompareDiffKey[]
  iconControl?: ReactNode
}

const EMPTY_IDS: readonly string[] = []

/** Aligned comparison diff card highlighting differing properties with a crisp 2px foreground tick. */
export const CompareDiffCard = memo(function CompareDiffCard({
  nodeId,
  entityType,
  typeLabel,
  data,
  compareKeys,
  iconControl,
}: CompareDiffCardProps) {
  const store = useMindMapStore()
  const comparedNodeIds = useExploreStore((state) =>
    state.activeMode?.kind === 'compare' ? state.activeMode.nodeIds : EMPTY_IDS,
  )

  const resolvedKeys = useMemo<readonly CompareDiffKey[]>(() => {
    if (compareKeys) return compareKeys
    const { nodes } = store.getState().graph.document
    const compareNodes = comparedNodeIds
      .map((id) => nodes.find((candidate) => candidate.id === id))
      .filter((node): node is NonNullable<typeof node> => Boolean(node))

    const keyOrder: string[] = []
    const seen = new Set<string>()
    for (const node of compareNodes) {
      if (!isEntityNode(node)) continue
      for (const prop of node.data.properties) {
        if (!seen.has(prop.key)) {
          seen.add(prop.key)
          keyOrder.push(prop.key)
        }
      }
    }

    return keyOrder.map((key) => {
      const values = compareNodes.map(
        (node) => getEntityProperty(node, key) ?? '',
      )
      const allSame =
        values.length > 0 && values.every((value) => value === values[0])
      return { key, allSame }
    })
  }, [compareKeys, store, comparedNodeIds])

  return (
    <div className="flex flex-col">
      <div
        className={cn(
          'flex items-start gap-1 py-2 pr-2.5',
          !iconControl && 'pl-2.5',
        )}
      >
        {iconControl}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pl-1">
          <EntityTypeLabel label={typeLabel} />
          <div className="truncate text-base font-medium text-foreground">
            {data.label || <span className="font-normal text-muted">Untitled</span>}
          </div>
        </div>
      </div>

      {resolvedKeys.length > 0 ? (
        <div className="divide-y divide-border border-t border-border">
          {resolvedKeys.map(({ key, allSame }) => {
            const rawValue = findPropertyValue(data.properties, key) ?? ''
            const hasValue = rawValue.trim().length > 0
            const isNumeric = hasValue && parsePropertyNumber(rawValue) !== null

            return (
              <PropertyCellPopover
                key={key}
                nodeId={nodeId}
                entityType={entityType}
                mode="edit"
                propertyKey={key}
                currentValue={rawValue}
                triggerAriaLabel={`Edit ${key}`}
                triggerTitle={hasValue ? `${key}: ${rawValue}` : `Set ${key}`}
                triggerClassName="relative flex h-7 w-full items-center justify-between gap-2 px-2.5 text-sm transition-colors hover:bg-hover"
              >
                {!allSame && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-[2px] bg-foreground"
                  />
                )}
                <span className="shrink-0 truncate text-xs text-muted">
                  {key}
                </span>
                <span
                  className={cn(
                    'min-w-0 truncate text-right',
                    isNumeric && 'tabular-nums',
                    !hasValue
                      ? 'text-muted'
                      : allSame
                        ? 'text-muted'
                        : 'text-foreground',
                  )}
                >
                  {hasValue ? rawValue : '—'}
                </span>
              </PropertyCellPopover>
            )
          })}
        </div>
      ) : (
        <div className="flex h-7 items-center border-t border-border px-2.5 text-xs text-muted">
          No properties to compare.
        </div>
      )}
    </div>
  )
})
