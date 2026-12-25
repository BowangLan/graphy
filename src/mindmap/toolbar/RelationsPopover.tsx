import { memo, useMemo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { Checkbox } from '../../components/ui/checkbox'
import { ChoiceGroup } from '../../components/ui/choice-group'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import { Separator } from '../../components/ui/separator'
import { Switch } from '../../components/ui/switch'
import { getEdgeVerbCounts } from '../../graph/queries'
import { getSemanticEdgeStyle } from '../edges/semantic'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useExploreStore, type EdgeLabelMode } from '../state/explore'
import { useGraph } from '../state/store'

const EDGE_LABEL_OPTIONS: readonly { value: EdgeLabelMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'always', label: 'Always' },
  { value: 'off', label: 'Off' },
]

/** Toolbar popover for filtering relationship verbs and edge display options. */
export const RelationsPopover = memo(function RelationsPopover() {
  const document = useGraph((graph) => graph.document)
  const hiddenEdgeLabels = useExploreStore((state) => state.hiddenEdgeLabels)
  const toggleHiddenEdgeLabel = useExploreStore(
    (state) => state.toggleHiddenEdgeLabel,
  )
  const onlyEdgeLabel = useExploreStore((state) => state.onlyEdgeLabel)
  const showAllEdgeLabels = useExploreStore((state) => state.showAllEdgeLabels)
  const edgeLabelMode = useExploreStore((state) => state.edgeLabelMode)
  const setEdgeLabelMode = useExploreStore((state) => state.setEdgeLabelMode)
  const semanticEdgeStyles = useExploreStore(
    (state) => state.semanticEdgeStyles,
  )
  const setSemanticEdgeStyles = useExploreStore(
    (state) => state.setSemanticEdgeStyles,
  )
  const hideUnconnectedByFilter = useExploreStore(
    (state) => state.hideUnconnectedByFilter,
  )
  const setHideUnconnectedByFilter = useExploreStore(
    (state) => state.setHideUnconnectedByFilter,
  )

  const [isOpen, setIsOpen] = useState(false)
  const finalFocus = useReturnFocus(isOpen)

  const verbCounts = useMemo(() => getEdgeVerbCounts(document), [document])
  const allLabels = useMemo(
    () => verbCounts.map((entry) => entry.label),
    [verbCounts],
  )
  const totalCount = allLabels.length
  const visibleCount = useMemo(
    () => allLabels.filter((label) => !hiddenEdgeLabels.has(label)).length,
    [allLabels, hiddenEdgeLabels],
  )
  const isFiltered = totalCount > 0 && visibleCount < totalCount

  const hideAllLabels = () => {
    useExploreStore.setState({ hiddenEdgeLabels: new Set(allLabels) })
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            onMouseDown={(event) => event.preventDefault()}
            className="border-border bg-surface px-2.5 text-sm"
          />
        }
      >
        <span className={isFiltered ? 'text-foreground' : undefined}>
          Relations
        </span>
        {isFiltered && (
          <span className="text-xs text-foreground tabular-nums">
            · {visibleCount}/{totalCount}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        finalFocus={finalFocus}
        className="w-76 gap-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-base font-medium">Relations</span>
          {totalCount > 0 && (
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
          <div className="flex max-h-52 flex-col gap-0.5 overflow-y-auto">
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

        <Separator />

        <ChoiceGroup
          label="Edge Labels"
          options={EDGE_LABEL_OPTIONS}
          value={edgeLabelMode}
          onValueChange={setEdgeLabelMode}
          className="grid grid-cols-3 gap-1"
        />

        <div className="flex flex-col gap-2 pt-0.5">
          <Switch
            label="Semantic Edge Styles"
            checked={semanticEdgeStyles}
            onCheckedChange={setSemanticEdgeStyles}
          />
          <Switch
            label="Hide Unconnected Nodes"
            checked={hideUnconnectedByFilter}
            onCheckedChange={setHideUnconnectedByFilter}
          />
        </div>
      </PopoverContent>
    </Popover>
  )
})
