import { memo, useMemo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { Checkbox } from '../../components/ui/checkbox'
import { cn } from '../../components/ui/cn'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import { Separator } from '../../components/ui/separator'
import { Switch } from '../../components/ui/switch'
import { isEntityNode, type NodeType } from '../../graph/model'
import { getEdgeVerbCounts } from '../../graph/queries'
import { getSemanticEdgeStyle } from '../edges/semantic'
import { getEntityTypeLabel } from '../explore/explore-helpers'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useExploreStore } from '../state/explore'
import { useEntityTypes, useGraph } from '../state/store'

const HIDE_ALL_SENTINEL = '\u0000__none__'

type TypeFilterEntry = {
  type: NodeType
  label: string
  count: number
}

/** Subtractive per-view filter for entity types and relationship verbs. */
export const FilterPopover = memo(function FilterPopover() {
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()

  const hiddenTypes = useExploreStore((state) => state.hiddenTypes)
  const toggleHiddenType = useExploreStore((state) => state.toggleHiddenType)
  const showAllTypes = useExploreStore((state) => state.showAllTypes)
  const hiddenEdgeLabels = useExploreStore((state) => state.hiddenEdgeLabels)
  const toggleHiddenEdgeLabel = useExploreStore(
    (state) => state.toggleHiddenEdgeLabel,
  )
  const onlyEdgeLabel = useExploreStore((state) => state.onlyEdgeLabel)
  const showAllEdgeLabels = useExploreStore((state) => state.showAllEdgeLabels)
  const hideUnconnectedByFilter = useExploreStore(
    (state) => state.hideUnconnectedByFilter,
  )
  const setHideUnconnectedByFilter = useExploreStore(
    (state) => state.setHideUnconnectedByFilter,
  )
  const resetActiveViewFilters = useExploreStore(
    (state) => state.resetActiveViewFilters,
  )

  const [isOpen, setIsOpen] = useState(false)
  const finalFocus = useReturnFocus(isOpen)

  const typeEntries = useMemo<TypeFilterEntry[]>(() => {
    const counts = new Map<NodeType, number>()
    const seen = new Set<NodeType>()
    for (const node of document.nodes) {
      counts.set(node.type, (counts.get(node.type) ?? 0) + 1)
    }

    const entries: TypeFilterEntry[] = []
    for (const entity of entityTypes) {
      seen.add(entity.type)
      entries.push({
        type: entity.type,
        label: entity.label,
        count: counts.get(entity.type) ?? 0,
      })
    }

    for (const node of document.nodes) {
      if (isEntityNode(node) && !seen.has(node.type)) {
        seen.add(node.type)
        entries.push({
          type: node.type,
          label: getEntityTypeLabel(document, node.type),
          count: counts.get(node.type) ?? 0,
        })
      }
    }

    const textCount = counts.get('text') ?? 0
    if (textCount > 0 || hiddenTypes.has('text')) {
      entries.push({
        type: 'text',
        label: 'Text',
        count: textCount,
      })
    }

    return entries
  }, [document, entityTypes, hiddenTypes])

  const verbCounts = useMemo(() => getEdgeVerbCounts(document), [document])
  const allLabels = useMemo(
    () => verbCounts.map((entry) => entry.label),
    [verbCounts],
  )
  const totalVerbCount = allLabels.length
  const visibleVerbCount = useMemo(
    () => allLabels.filter((label) => !hiddenEdgeLabels.has(label)).length,
    [allLabels, hiddenEdgeLabels],
  )

  const activeCount =
    (hiddenTypes.size > 0 ? 1 : 0) +
    (visibleVerbCount < totalVerbCount ? 1 : 0) +
    (hideUnconnectedByFilter ? 1 : 0)
  const isFiltered = activeCount > 0

  const hideAllLabels = () => {
    onlyEdgeLabel(HIDE_ALL_SENTINEL, allLabels)
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            onMouseDown={(event) => event.preventDefault()}
            className={cn(
              'h-8 border-border bg-surface px-2.5 text-sm',
              isFiltered && 'border-border-strong bg-hover text-foreground',
            )}
          />
        }
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M2 3h12L9.5 8.25v4.25l-3 1.5V8.25L2 3Z" />
        </svg>
        <span>Filter</span>
        {isFiltered && (
          <span className="text-xs text-foreground tabular-nums">
            · {activeCount}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        finalFocus={finalFocus}
        className="max-h-[80vh] w-80 gap-2.5 overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-base font-medium">Filter</span>
          <Button
            variant="ghost"
            size="small"
            disabled={!isFiltered}
            onClick={resetActiveViewFilters}
            className="h-6 px-1.5 text-xs"
          >
            Reset Filters
          </Button>
        </div>

        {typeEntries.length > 0 && (
          <>
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium tracking-wide text-muted uppercase">
                  Entity Types
                </span>
                {hiddenTypes.size > 0 && (
                  <Button
                    variant="ghost"
                    size="small"
                    onClick={showAllTypes}
                    className="h-6 px-1.5 text-xs"
                  >
                    All
                  </Button>
                )}
              </div>
              <div className="flex max-h-44 flex-col gap-0.5 overflow-y-auto">
                {typeEntries.map((entry) => {
                  const checked = !hiddenTypes.has(entry.type)
                  return (
                    <div
                      key={entry.type}
                      className="flex h-7 items-center justify-between gap-2 px-1 transition-colors hover:bg-hover"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleHiddenType(entry.type)}
                        className="min-w-0 flex-1"
                        label={
                          <span className="truncate text-sm">{entry.label}</span>
                        }
                      />
                      <span className="min-w-5 shrink-0 text-right text-xs text-muted tabular-nums">
                        {entry.count}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
            <Separator />
          </>
        )}

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium tracking-wide text-muted uppercase">
              Relations
            </span>
            {totalVerbCount > 0 && (
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="small"
                  onClick={showAllEdgeLabels}
                  className="h-6 px-1.5 text-xs"
                >
                  All
                </Button>
                <Button
                  variant="ghost"
                  size="small"
                  onClick={hideAllLabels}
                  className="h-6 px-1.5 text-xs"
                >
                  None
                </Button>
              </div>
            )}
          </div>

          {verbCounts.length === 0 ? (
            <p className="text-sm text-muted">
              No labeled relationships in this graph yet.
            </p>
          ) : (
            <div className="flex max-h-48 flex-col gap-0.5 overflow-y-auto">
              {verbCounts.map(({ label, count }) => {
                const checked = !hiddenEdgeLabels.has(label)
                const style = getSemanticEdgeStyle(label)
                const dashArray =
                  style.dash.length > 0 ? style.dash.join(' ') : undefined

                return (
                  <div
                    key={label}
                    className="group flex h-7 items-center justify-between gap-2 px-1 transition-colors hover:bg-hover"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggleHiddenEdgeLabel(label)}
                      className="min-w-0 flex-1"
                      label={
                        <span className="flex min-w-0 items-center gap-1.5">
                          <svg
                            width="22"
                            height="8"
                            viewBox="0 0 22 8"
                            fill="none"
                            stroke="currentColor"
                            className="shrink-0 text-muted"
                            aria-hidden="true"
                          >
                            <line
                              x1="0"
                              y1="4"
                              x2="19"
                              y2="4"
                              strokeWidth={style.width}
                              strokeDasharray={dashArray}
                            />
                          </svg>
                          <span className="truncate text-sm">{label}</span>
                        </span>
                      }
                    />
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onlyEdgeLabel(label, allLabels)}
                        className="h-5 px-1 text-xs text-muted opacity-0 transition-colors group-hover:opacity-100 hover:bg-surface hover:text-foreground focus-visible:opacity-100"
                      >
                        Only
                      </button>
                      <span className="min-w-5 text-right text-xs text-muted tabular-nums">
                        {count}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div className="pt-1">
            <Switch
              label="Hide Unconnected Nodes"
              checked={hideUnconnectedByFilter}
              onCheckedChange={setHideUnconnectedByFilter}
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
})
