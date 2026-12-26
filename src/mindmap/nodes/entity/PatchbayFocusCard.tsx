import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Button } from '../../../components/ui/button'
import { ChoiceGroup } from '../../../components/ui/choice-group'
import { cn } from '../../../components/ui/cn'
import { CloseIcon, PlusIcon } from '../../../components/ui/icons'
import { Tab, TabPanel, Tabs, TabsList } from '../../../components/ui/tabs'
import { Textarea } from '../../../components/ui/textarea'
import { getAttributes, normalizeKey } from '../../../graph/attributes'
import type { EntityNodeData, EntityNodeType } from '../../../graph/model'
import * as ops from '../../../graph/operations'
import { useExploreStore } from '../../state/explore'
import { useGraph, useRun } from '../../state/store'
import { EntityTypeLabel } from './EntityTypeLabel'
import { formatGravityFilterQuery } from './notes'
import { NotesPreview } from './NotesPreview'
import { computePatchbayRelations } from './patchbay'
import { PropertyCellPopover } from './PropertyCellPopover'
import type { RowAnchorsChangeHandler } from './types'

export type PatchbayFocusCardProps = {
  nodeId: string
  entityType: EntityNodeType
  typeLabel: string
  data: EntityNodeData
  iconControl?: ReactNode
  onNeighborClick?: (neighborId: string) => void
  onJumpToNode?: (nodeId: string) => void
  onRowAnchorsChange?: RowAnchorsChangeHandler
}

type FocusTab = 'overview' | 'notes'
type NotesMode = 'write' | 'preview'

const NOTES_MODE_OPTIONS = [
  { value: 'write', label: 'Write' },
  { value: 'preview', label: 'Preview' },
] as const

/** In-place 340px Part-the-Waters Focus Card with properties, patchbay relation rows, and notes. */
export const PatchbayFocusCard = memo(function PatchbayFocusCard({
  nodeId,
  entityType,
  typeLabel,
  data,
  iconControl,
  onNeighborClick,
  onJumpToNode,
  onRowAnchorsChange,
}: PatchbayFocusCardProps) {
  const run = useRun()
  const document = useGraph((graph) => graph.document)

  const [tab, setTab] = useState<FocusTab>('overview')
  const [notesMode, setNotesMode] = useState<NotesMode>('write')

  const cardRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const schema = document.entityTypes?.find(t => t.type === entityType)
  const properties = useMemo(() => {
    const rows = data.properties.filter(({ key, value }) => key.trim() || value.trim())
    const present = new Set(rows.map(p => normalizeKey(p.key)))
    for (const field of getAttributes(schema)) {
      if (!present.has(normalizeKey(field.key))) rows.push({ key: field.key, value: '' })
    }
    return rows
  }, [data.properties, schema])

  const existingKeys = useMemo(
    () => data.properties.map((prop) => prop.key).filter((k) => k.trim()),
    [data.properties],
  )

  const { incoming, outgoing } = useMemo(
    () => computePatchbayRelations(document, nodeId),
    [document, nodeId],
  )

  const incomingCount = useMemo(
    () => incoming.reduce((sum, group) => sum + group.items.length, 0),
    [incoming],
  )
  const outgoingCount = useMemo(
    () => outgoing.reduce((sum, group) => sum + group.items.length, 0),
    [outgoing],
  )

  const measureAnchors = useCallback(() => {
    if (!onRowAnchorsChange) return
    if (tab !== 'overview') {
      onRowAnchorsChange(nodeId, null)
      return
    }
    const cardEl = cardRef.current
    if (!cardEl) return
    const frameEl = cardEl.closest('[data-node-frame]') ?? cardEl
    const frameRect = frameEl.getBoundingClientRect()
    if (frameRect.height <= 0) return

    const scrollRect = scrollRef.current?.getBoundingClientRect()
    const minY = scrollRect
      ? Math.max(4, scrollRect.top - frameRect.top + 4)
      : 4
    const maxY = scrollRect
      ? Math.min(frameRect.height - 4, scrollRect.bottom - frameRect.top - 4)
      : Math.max(4, frameRect.height - 4)

    const anchors = new Map<string, number>()
    const rows = cardEl.querySelectorAll<HTMLElement>('[data-patchbay-edge-id]')
    for (const row of rows) {
      const edgeId = row.dataset.patchbayEdgeId
      if (!edgeId) continue
      const rowRect = row.getBoundingClientRect()
      const rawCenterY = rowRect.top - frameRect.top + rowRect.height / 2
      const clampedY = Math.max(minY, Math.min(maxY, rawCenterY))
      anchors.set(edgeId, clampedY)
    }
    onRowAnchorsChange(nodeId, anchors)
  }, [nodeId, onRowAnchorsChange, tab])

  useLayoutEffect(() => {
    measureAnchors()
    if (!onRowAnchorsChange) return
    const cardEl = cardRef.current
    const frameEl = cardEl?.closest('[data-node-frame]') ?? cardEl
    let observer: ResizeObserver | null = null
    if (frameEl && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => measureAnchors())
      observer.observe(frameEl)
    }
    return () => {
      observer?.disconnect()
    }
  }, [measureAnchors, onRowAnchorsChange, incoming, outgoing, properties])

  useLayoutEffect(() => {
    return () => {
      onRowAnchorsChange?.(nodeId, null)
    }
  }, [nodeId, onRowAnchorsChange])

  const handleFilterSimilar = (key: string, value: string) => {
    if (!key.trim() || !value.trim()) return
    useExploreStore.getState().setActiveMode({
      kind: 'gravity',
      query: formatGravityFilterQuery(key, value),
      hopDepth: 1,
      direction: 'both',
      pinnedIds: new Set(),
      excludedIds: new Set(),
    })
  }

  const handleNeighborSelect = (neighborId: string) => {
    if (onNeighborClick) {
      onNeighborClick(neighborId)
      return
    }
    run(ops.selectNodes([neighborId]))
    onJumpToNode?.(neighborId)
  }

  const handleOpenSummon = () => {
    useExploreStore.getState().openSummon({
      sourceId: nodeId,
      portId: 'right',
      direction: 'out',
    })
  }

  return (
    <div
      ref={cardRef}
      className="flex max-h-[360px] flex-col"
      data-patchbay-card={nodeId}
    >
      {/* Header */}
      <div
        className={cn(
          'flex items-start gap-1.5 py-2 pr-2',
          !iconControl && 'pl-2.5',
        )}
      >
        {iconControl}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pl-0.5">
          <EntityTypeLabel label={typeLabel} />
          <button
            type="button"
            data-canvas-interactive=""
            title="Click to Edit Title"
            onClick={() => run(ops.edit(nodeId))}
            className="w-full truncate text-left text-base font-medium text-foreground transition-colors hover:bg-hover"
          >
            {data.label || (
              <span className="font-normal text-muted">Untitled</span>
            )}
          </button>
        </div>
        <div
          data-canvas-interactive=""
          className="flex shrink-0 items-center gap-0.5"
        >
          <button
            type="button"
            aria-label="Open Full Editor"
            title="Open Full Editor"
            onClick={() => useExploreStore.getState().setFullNotesNode(nodeId)}
            className="flex size-6 items-center justify-center border border-transparent text-sm text-muted transition-colors hover:bg-hover hover:text-foreground"
          >
            <span aria-hidden="true">⤢</span>
          </button>
          <button
            type="button"
            aria-label="Fold Card"
            title="Fold Card"
            onClick={() => useExploreStore.getState().setUnfoldedNode(null)}
            className="flex size-6 items-center justify-center border border-transparent text-muted transition-colors hover:bg-hover hover:text-foreground"
          >
            <CloseIcon width={12} height={12} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        value={tab}
        onValueChange={(next) => {
          if (next === 'overview' || next === 'notes') setTab(next)
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <TabsList
          data-canvas-interactive=""
          className="gap-3 border-t border-border px-2.5"
        >
          <Tab value="overview" className="h-7 px-0.5 text-sm">
            Overview
          </Tab>
          <Tab value="notes" className="h-7 px-0.5 text-sm">
            Notes
          </Tab>
        </TabsList>

        <TabPanel value="overview" className="min-h-0 flex-1 pt-0">
          <div
            ref={scrollRef}
            data-canvas-interactive=""
            onScroll={measureAnchors}
            className="max-h-[260px] overflow-y-auto"
          >
            {/* Properties Grid */}
            <div className="flex items-center justify-between px-2.5 py-1.5">
              <span className="text-xs font-medium tracking-wider text-muted uppercase">
                Properties
              </span>
              <span className="text-xs text-muted tabular-nums">
                {properties.length}
              </span>
            </div>

            {properties.length > 0 ? (
              <div className="divide-y divide-border border-y border-border">
                {properties.map((prop) => {
                  const hasValue = prop.value.trim().length > 0
                  return (
                    <div
                      key={prop.key}
                      className="flex items-center text-sm tabular-nums"
                    >
                      <span
                        title={prop.key}
                        className="w-[38%] shrink-0 truncate border-r border-border px-2.5 py-1 text-xs text-muted"
                      >
                        {prop.key}
                      </span>
                      <PropertyCellPopover
                        nodeId={nodeId}
                        entityType={entityType}
                        mode="edit"
                        propertyKey={prop.key}
                        currentValue={prop.value}
                        triggerAriaLabel={`Edit ${prop.key}`}
                        triggerTitle={
                          hasValue ? `${prop.key}: ${prop.value}` : `Set ${prop.key}`
                        }
                        triggerClassName="flex min-w-0 flex-1 items-center px-2 py-1 text-left text-sm transition-colors hover:bg-hover"
                      >
                        <span
                          className={cn(
                            'truncate',
                            hasValue ? 'text-foreground' : 'text-muted',
                          )}
                        >
                          {hasValue ? prop.value : '—'}
                        </span>
                      </PropertyCellPopover>
                      {hasValue && (
                        <button
                          type="button"
                          data-canvas-interactive=""
                          aria-label={`Filter Similar: ${prop.key} = ${prop.value}`}
                          title="Filter Similar"
                          onClick={() =>
                            handleFilterSimilar(prop.key, prop.value)
                          }
                          className="flex size-6 shrink-0 items-center justify-center border-l border-border text-xs text-muted transition-colors hover:bg-hover hover:text-foreground"
                        >
                          <svg
                            width="11"
                            height="11"
                            viewBox="0 0 16 16"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            aria-hidden="true"
                          >
                            <path d="M2 3.5h12l-4.5 5v4l-3-1.5v-2.5z" />
                          </svg>
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="border-t border-border px-2.5 py-1.5 text-xs text-muted">
                No properties yet.
              </div>
            )}

            <div className="border-b border-border px-2 py-1">
              <PropertyCellPopover
                nodeId={nodeId}
                entityType={entityType}
                mode="add"
                existingKeys={existingKeys}
                triggerAriaLabel="Add Property"
                triggerClassName="inline-flex h-6 items-center gap-1 px-1.5 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-foreground"
              >
                <PlusIcon width={10} height={10} />
                Add Property
              </PropertyCellPopover>
            </div>

            {/* Hardware-Patchbay Relation Rows */}
            <div className="flex flex-col">
              {/* Incoming */}
              <div className="flex items-center justify-between px-2.5 pt-2 pb-1">
                <span className="text-xs font-medium tracking-wider text-muted uppercase">
                  ← Incoming
                </span>
                <span className="text-xs text-muted tabular-nums">
                  {incomingCount}
                </span>
              </div>
              {incoming.length > 0 ? (
                <div className="flex flex-col">
                  {incoming.map((group) => (
                    <div key={`in-${group.verb}`} className="flex flex-col">
                      <div className="border-t border-border bg-background px-2.5 py-0.5 text-[10px] font-medium tracking-wider text-muted uppercase">
                        {group.verb}
                      </div>
                      <div className="divide-y divide-border border-t border-border">
                        {group.items.map((item) => (
                          <button
                            key={item.edgeId}
                            type="button"
                            data-canvas-interactive=""
                            data-patchbay-edge-id={item.edgeId}
                            onClick={() =>
                              handleNeighborSelect(item.neighborId)
                            }
                            className="group/row flex w-full items-center justify-between gap-2 px-2.5 py-1 text-left text-sm text-foreground transition-colors hover:bg-hover"
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className="size-1.5 shrink-0 bg-border-strong transition-colors group-hover/row:bg-foreground"
                              />
                              <span className="truncate">
                                {item.neighborLabel}
                              </span>
                            </span>
                            <span className="shrink-0 text-xs text-muted">
                              {item.neighborTypeLabel}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="px-2.5 pb-1.5 text-xs text-muted">
                  No incoming edges.
                </div>
              )}

              {/* Outgoing */}
              <div className="flex items-center justify-between border-t border-border px-2.5 pt-2 pb-1">
                <span className="text-xs font-medium tracking-wider text-muted uppercase">
                  → Outgoing
                </span>
                <span className="text-xs text-muted tabular-nums">
                  {outgoingCount}
                </span>
              </div>
              {outgoing.length > 0 ? (
                <div className="flex flex-col">
                  {outgoing.map((group) => (
                    <div key={`out-${group.verb}`} className="flex flex-col">
                      <div className="border-t border-border bg-background px-2.5 py-0.5 text-[10px] font-medium tracking-wider text-muted uppercase">
                        {group.verb}
                      </div>
                      <div className="divide-y divide-border border-t border-border">
                        {group.items.map((item) => (
                          <button
                            key={item.edgeId}
                            type="button"
                            data-canvas-interactive=""
                            data-patchbay-edge-id={item.edgeId}
                            onClick={() =>
                              handleNeighborSelect(item.neighborId)
                            }
                            className="group/row flex w-full items-center justify-between gap-2 px-2.5 py-1 text-left text-sm text-foreground transition-colors hover:bg-hover"
                          >
                            <span className="truncate">
                              {item.neighborLabel}
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5">
                              <span className="text-xs text-muted">
                                {item.neighborTypeLabel}
                              </span>
                              <span
                                aria-hidden="true"
                                className="size-1.5 shrink-0 bg-border-strong transition-colors group-hover/row:bg-foreground"
                              />
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="px-2.5 pb-1.5 text-xs text-muted">
                  No outgoing edges.
                </div>
              )}

              <div className="border-t border-border px-2 py-1">
                <button
                  type="button"
                  data-canvas-interactive=""
                  onClick={handleOpenSummon}
                  className="inline-flex h-6 items-center gap-1 px-1.5 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-foreground"
                >
                  <PlusIcon width={10} height={10} />
                  Connect
                </button>
              </div>
            </div>
          </div>
        </TabPanel>

        <TabPanel value="notes" className="min-h-0 flex-1 pt-0">
          <div
            data-canvas-interactive=""
            className="flex max-h-[260px] flex-col gap-2 overflow-y-auto p-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <ChoiceGroup
                label={<span className="sr-only">Notes Mode</span>}
                options={NOTES_MODE_OPTIONS}
                value={notesMode}
                onValueChange={setNotesMode}
                className="grid grid-cols-2 border border-border"
                optionClassName="h-7 px-2.5 text-xs"
              />
              <Button
                type="button"
                variant="ghost"
                size="small"
                onClick={() =>
                  useExploreStore.getState().setFullNotesNode(nodeId)
                }
              >
                Open Full Editor
              </Button>
            </div>

            {notesMode === 'write' ? (
              <Textarea
                data-canvas-interactive=""
                aria-label="Entity Notes"
                value={data.notes ?? ''}
                placeholder="Write notes… Use [[Entity Name]] to link nodes."
                onChange={(event) =>
                  run(ops.setEntityNotes(nodeId, event.target.value))
                }
                onKeyDown={(event) => event.stopPropagation()}
                className="min-h-[140px] border-border bg-background text-sm"
              />
            ) : (
              <div className="min-h-[140px] border border-border bg-background p-2">
                <NotesPreview
                  notes={data.notes ?? ''}
                  onSelectNode={handleNeighborSelect}
                />
              </div>
            )}
          </div>
        </TabPanel>
      </Tabs>
    </div>
  )
})
