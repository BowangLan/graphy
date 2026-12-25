import { memo } from 'react'
import type { EntityNodeType } from '../../../graph/model'
import type { NodeContentProps } from '../node-views'
import { CompareDiffCard } from './CompareDiffCard'
import { EntityDetails } from './EntityDetails'
import { EntityEditor } from './EntityEditor'
import { GraphSheetRow } from './GraphSheetRow'
import { PatchbayFocusCard } from './PatchbayFocusCard'

/**
 * Spatial entity node renderer switching between editing, unfolded Patchbay Focus Card,
 * Sheet row, Compare diff card, Pivot header tile, expanded details, and compact card.
 */
export const EntityNode = memo(function EntityNode({
  id,
  type,
  data,
  entityType,
  isEditing,
  isExpanded,
  isUnfolded,
  isSheetRow,
  isCompareCard,
  isPivotHeaderTile,
  iconControl,
  sheetColumns,
  compareKeys,
  onNeighborClick,
  onJumpToNode,
  onRowAnchorsChange,
  onChange,
  onDone,
}: NodeContentProps<EntityNodeType>) {
  const typeLabel = entityType?.label ?? 'Entity'

  if (isEditing) {
    return (
      <EntityEditor
        typeLabel={typeLabel}
        data={data}
        onChange={onChange}
        onDone={onDone}
      />
    )
  }

  if (isUnfolded) {
    return (
      <PatchbayFocusCard
        nodeId={id}
        entityType={type}
        typeLabel={typeLabel}
        data={data}
        iconControl={iconControl}
        onNeighborClick={onNeighborClick}
        onJumpToNode={onJumpToNode}
        onRowAnchorsChange={onRowAnchorsChange}
      />
    )
  }

  if (isSheetRow) {
    return (
      <GraphSheetRow
        nodeId={id}
        entityType={type}
        data={data}
        columns={sheetColumns}
        iconControl={iconControl}
      />
    )
  }

  if (isCompareCard) {
    return (
      <CompareDiffCard
        nodeId={id}
        entityType={type}
        typeLabel={typeLabel}
        data={data}
        compareKeys={compareKeys}
        iconControl={iconControl}
      />
    )
  }

  if (isPivotHeaderTile) {
    return (
      <div
        title={data.label || 'Untitled'}
        className="truncate pr-2 pl-1 text-sm font-medium text-foreground"
      >
        {data.label || <span className="font-normal text-muted">Untitled</span>}
      </div>
    )
  }

  if (isExpanded) {
    return <EntityDetails typeLabel={typeLabel} data={data} />
  }

  const attributes = entityType?.collapsedAttributes?.flatMap((key) => {
    const value = data.properties
      .find((prop) => prop.key.trim() === key)
      ?.value.trim()
    return value ? [{ key, value }] : []
  })

  return (
    <div className="pr-2.5 pl-1">
      <div className="text-base wrap-break-word whitespace-pre-wrap">
        {data.label || <span className="text-muted">Untitled</span>}
      </div>
      {attributes && attributes.length > 0 && (
        <dl className="mt-1 flex flex-col gap-0.5 text-sm">
          {attributes.map(({ key, value }) => (
            <div
              key={key}
              className="flex items-baseline justify-between gap-2"
            >
              <dt
                className="max-w-2/5 shrink-0 truncate text-muted"
                title={key}
              >
                {key}
              </dt>
              <dd className="truncate text-right" title={value}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
})
