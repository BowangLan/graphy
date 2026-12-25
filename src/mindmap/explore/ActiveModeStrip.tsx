import { memo, useMemo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { cn } from '../../components/ui/cn'
import { findAllSimplePaths, getNodeDisplayLabel } from '../../graph/queries'
import { useExploreStore, type CorralExploreMode } from '../state/explore'
import { useGraph } from '../state/store'
import { getEntityTypeLabel, LENS_LABELS } from './explore-helpers'
import { PivotConfigPopover } from './PivotConfigPopover'

const GRAVITY_HOP_OPTIONS: readonly {
  value: '0' | '1' | '2' | '3'
  label: string
}[] = [
  { value: '0', label: '0' },
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: '3', label: '3' },
]

const GRAVITY_DIR_OPTIONS: readonly {
  value: 'in' | 'both' | 'out'
  label: string
}[] = [
  { value: 'in', label: 'In' },
  { value: 'both', label: 'Both' },
  { value: 'out', label: 'Out' },
]

const CORRAL_TAB_OPTIONS: readonly {
  value: CorralExploreMode['tab']
  label: string
}[] = [
  { value: 'missing', label: 'Missing' },
  { value: 'broken', label: 'Broken' },
  { value: 'single-threaded', label: 'Single-Threaded' },
]

const COMPARE_DEPTH_OPTIONS: readonly { value: '1' | '2'; label: string }[] = [
  { value: '1', label: '1 Hop' },
  { value: '2', label: '2 Hops' },
]

export type ActiveModeStripProps = {
  onConfigurePivot?: () => void
  onToggleRibbonUnroll?: () => void
}

const STRIP_BTN_CLASS = 'h-8 border-0 px-2 text-xs'

/** Floating top-center monochrome strip showing active spatial modes, lenses, pins, and proxies. */
export const ActiveModeStrip = memo(function ActiveModeStrip({
  onConfigurePivot,
  onToggleRibbonUnroll,
}: ActiveModeStripProps) {
  const document = useGraph((graph) => graph.document)

  const activeMode = useExploreStore((state) => state.activeMode)
  const activeLens = useExploreStore((state) => state.activeLens)
  const workingSetIds = useExploreStore((state) => state.workingSetIds)
  const pulledProxyIds = useExploreStore((state) => state.pulledProxyIds)
  const unfoldedNodeId = useExploreStore((state) => state.unfoldedNodeId)

  const setActiveMode = useExploreStore((state) => state.setActiveMode)
  const clearActiveMode = useExploreStore((state) => state.clearActiveMode)
  const setActiveLens = useExploreStore((state) => state.setActiveLens)
  const clearWorkingSet = useExploreStore((state) => state.clearWorkingSet)
  const clearProxies = useExploreStore((state) => state.clearProxies)
  const setUnfoldedNode = useExploreStore((state) => state.setUnfoldedNode)
  const setHygieneOpen = useExploreStore((state) => state.setHygieneOpen)

  const [pivotDialogOpen, setPivotDialogOpen] = useState(false)

  const ribbonPathCount = useMemo(() => {
    if (
      activeMode?.kind !== 'ribbon' ||
      activeMode.mode !== 'paths' ||
      activeMode.seedIds.length < 2
    ) {
      return 0
    }
    return findAllSimplePaths(
      document,
      activeMode.seedIds[0],
      activeMode.seedIds[1],
      {
        maxHops: activeMode.maxHops,
        directed: activeMode.directed,
      },
    ).length
  }, [document, activeMode])

  const unfoldedLabel = useMemo(() => {
    if (!unfoldedNodeId) return null
    const node = document.nodes.find((n) => n.id === unfoldedNodeId)
    return node ? getNodeDisplayLabel(node) || 'Untitled' : null
  }, [document.nodes, unfoldedNodeId])

  const hasAnyActive =
    activeMode !== null ||
    activeLens !== null ||
    workingSetIds.size > 0 ||
    pulledProxyIds.length > 0 ||
    unfoldedNodeId !== null

  if (!hasAnyActive) return null

  const activeCount =
    Number(activeMode !== null) +
    Number(activeLens !== null) +
    Number(workingSetIds.size > 0) +
    Number(pulledProxyIds.length > 0) +
    Number(unfoldedNodeId !== null)

  const handleClearAll = () => {
    clearActiveMode()
    setActiveLens(null)
    clearWorkingSet()
    clearProxies()
    setUnfoldedNode(null)
    setHygieneOpen(false)
  }

  return (
    <>
      <div
        role="region"
        aria-label="Active Exploration Mode"
        className="fixed top-14 left-1/2 z-10 flex h-8 max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center divide-x divide-border overflow-x-auto border border-border bg-surface text-xs"
      >
        {activeMode?.kind === 'sheet' && (
          <>
            <span className="flex h-8 shrink-0 items-center px-2.5 font-medium text-foreground">
              Sheet: {getEntityTypeLabel(document, activeMode.entityType)}
            </span>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() =>
                setActiveMode((prev) =>
                  prev?.kind === 'sheet'
                    ? { ...prev, alignNeighbors: !prev.alignNeighbors }
                    : prev,
                )
              }
              className={cn(
                STRIP_BTN_CLASS,
                activeMode.alignNeighbors && 'bg-hover text-foreground',
              )}
            >
              Align Neighbors
            </Button>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() =>
                setActiveMode((prev) =>
                  prev?.kind === 'sheet'
                    ? { ...prev, compactMatches: !prev.compactMatches }
                    : prev,
                )
              }
              className={cn(
                STRIP_BTN_CLASS,
                activeMode.compactMatches && 'bg-hover text-foreground',
              )}
            >
              Compact Matches
            </Button>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={clearActiveMode}
              className={STRIP_BTN_CLASS}
            >
              Collapse (T)
            </Button>
          </>
        )}

        {activeMode?.kind === 'axis' && (
          <>
            <span className="flex h-8 shrink-0 items-center px-2.5 font-medium text-foreground">
              {activeMode.isTimeline ? 'Timeline' : 'Kanban'}:{' '}
              {getEntityTypeLabel(document, activeMode.entityType)} ·{' '}
              {activeMode.propertyKey}
            </span>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={clearActiveMode}
              className={STRIP_BTN_CLASS}
            >
              Exit Axis (Esc)
            </Button>
          </>
        )}

        {activeMode?.kind === 'gravity' && (
          <>
            <span className="flex h-8 max-w-44 shrink-0 items-center truncate px-2.5 font-medium text-foreground">
              Gravity: {activeMode.query}
            </span>
            <div className="flex h-8 shrink-0 items-center px-1.5">
              <ChoiceGroup
                label={<span className="sr-only">Hop Depth</span>}
                options={GRAVITY_HOP_OPTIONS}
                value={String(activeMode.hopDepth) as '0' | '1' | '2' | '3'}
                onValueChange={(val) =>
                  setActiveMode((prev) =>
                    prev?.kind === 'gravity'
                      ? { ...prev, hopDepth: Number(val) as 0 | 1 | 2 | 3 }
                      : prev,
                  )
                }
                className="flex items-center gap-0.5"
                optionClassName="h-6 min-w-5 px-1.5 text-xs tabular-nums"
              />
            </div>
            <div className="flex h-8 shrink-0 items-center px-1.5">
              <ChoiceGroup
                label={<span className="sr-only">Direction</span>}
                options={GRAVITY_DIR_OPTIONS}
                value={activeMode.direction}
                onValueChange={(direction) =>
                  setActiveMode((prev) =>
                    prev?.kind === 'gravity' ? { ...prev, direction } : prev,
                  )
                }
                className="flex items-center gap-0.5"
                optionClassName="h-6 px-1.5 text-xs"
              />
            </div>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={clearActiveMode}
              className={STRIP_BTN_CLASS}
            >
              Clear (Esc)
            </Button>
          </>
        )}

        {activeMode?.kind === 'compare' && (
          <>
            <span className="flex h-8 shrink-0 items-center px-2.5 font-medium text-foreground tabular-nums">
              Compare: {activeMode.nodeIds.length} Nodes
            </span>
            <div className="flex h-8 shrink-0 items-center px-1.5">
              <ChoiceGroup
                label={<span className="sr-only">Compare Depth</span>}
                options={COMPARE_DEPTH_OPTIONS}
                value={String(activeMode.depth) as '1' | '2'}
                onValueChange={(val) =>
                  setActiveMode((prev) =>
                    prev?.kind === 'compare'
                      ? { ...prev, depth: val === '2' ? 2 : 1 }
                      : prev,
                  )
                }
                className="flex items-center gap-0.5"
                optionClassName="h-6 px-1.5 text-xs"
              />
            </div>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() =>
                setActiveMode((prev) =>
                  prev?.kind === 'compare'
                    ? { ...prev, hideUnrelated: !prev.hideUnrelated }
                    : prev,
                )
              }
              className={cn(
                STRIP_BTN_CLASS,
                activeMode.hideUnrelated && 'bg-hover text-foreground',
              )}
            >
              Hide Unrelated
            </Button>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={clearActiveMode}
              className={STRIP_BTN_CLASS}
            >
              Exit Compare (Esc)
            </Button>
          </>
        )}

        {activeMode?.kind === 'pivot' && (
          <>
            <span className="flex h-8 shrink-0 items-center px-2.5 font-medium text-foreground">
              Pivot Matrix
            </span>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (onConfigurePivot) onConfigurePivot()
                else setPivotDialogOpen(true)
              }}
              className={STRIP_BTN_CLASS}
            >
              Configure
            </Button>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={clearActiveMode}
              className={STRIP_BTN_CLASS}
            >
              Exit Pivot (Esc)
            </Button>
          </>
        )}

        {activeMode?.kind === 'ribbon' && (
          <>
            {activeMode.mode === 'paths' ? (
              <div className="flex h-8 shrink-0 items-center gap-0.5 px-1.5">
                <Button
                  variant="ghost"
                  size="small"
                  aria-label="Previous Path"
                  disabled={ribbonPathCount <= 1}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() =>
                    setActiveMode((prev) =>
                      prev?.kind === 'ribbon' && ribbonPathCount > 0
                        ? {
                            ...prev,
                            activePathIndex:
                              (prev.activePathIndex - 1 + ribbonPathCount) %
                              ribbonPathCount,
                          }
                        : prev,
                    )
                  }
                  className="h-6 border-0 px-1.5 text-xs"
                >
                  &lt;
                </Button>
                <span className="px-1 font-medium text-foreground tabular-nums">
                  {ribbonPathCount > 0
                    ? `Path ${Math.min(activeMode.activePathIndex + 1, ribbonPathCount)} / ${ribbonPathCount}`
                    : 'No Paths'}
                </span>
                <Button
                  variant="ghost"
                  size="small"
                  aria-label="Next Path"
                  disabled={ribbonPathCount <= 1}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() =>
                    setActiveMode((prev) =>
                      prev?.kind === 'ribbon' && ribbonPathCount > 0
                        ? {
                            ...prev,
                            activePathIndex:
                              (prev.activePathIndex + 1) % ribbonPathCount,
                          }
                        : prev,
                    )
                  }
                  className="h-6 border-0 px-1.5 text-xs"
                >
                  &gt;
                </Button>
              </div>
            ) : (
              <span className="flex h-8 shrink-0 items-center px-2.5 font-medium text-foreground">
                Trace:{' '}
                {activeMode.direction === 'upstream'
                  ? 'Upstream'
                  : activeMode.direction === 'downstream'
                    ? 'Downstream'
                    : 'Both'}
              </span>
            )}

            {activeMode.mode === 'paths' && (
              <Button
                variant="ghost"
                size="small"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() =>
                  setActiveMode((prev) =>
                    prev?.kind === 'ribbon'
                      ? { ...prev, showAllPaths: !prev.showAllPaths }
                      : prev,
                  )
                }
                className={cn(
                  STRIP_BTN_CLASS,
                  activeMode.showAllPaths && 'bg-hover text-foreground',
                )}
              >
                All Paths
              </Button>
            )}

            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (onToggleRibbonUnroll) {
                  onToggleRibbonUnroll()
                } else {
                  setActiveMode((prev) =>
                    prev?.kind === 'ribbon'
                      ? { ...prev, isUnrolled: !prev.isUnrolled }
                      : prev,
                  )
                }
              }}
              className={cn(
                STRIP_BTN_CLASS,
                activeMode.isUnrolled && 'bg-hover text-foreground',
              )}
            >
              {activeMode.isUnrolled ? 'Fold (U)' : 'Unroll (U)'}
            </Button>

            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={clearActiveMode}
              className={STRIP_BTN_CLASS}
            >
              Exit (Esc)
            </Button>
          </>
        )}

        {activeMode?.kind === 'corral' && (
          <>
            <span className="flex h-8 shrink-0 items-center px-2.5 font-medium text-foreground">
              Hygiene Corral
            </span>
            <div className="flex h-8 shrink-0 items-center px-1.5">
              <ChoiceGroup
                label={<span className="sr-only">Hygiene Category</span>}
                options={CORRAL_TAB_OPTIONS}
                value={activeMode.tab}
                onValueChange={(tab) =>
                  setActiveMode((prev) =>
                    prev?.kind === 'corral' ? { ...prev, tab } : prev,
                  )
                }
                className="flex items-center gap-0.5"
                optionClassName="h-6 px-2 text-xs"
              />
            </div>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                clearActiveMode()
                setHygieneOpen(false)
              }}
              className={STRIP_BTN_CLASS}
            >
              Close (Esc)
            </Button>
          </>
        )}

        {unfoldedLabel && (
          <div className="flex h-8 shrink-0 items-center gap-1 px-2">
            <span className="max-w-32 truncate text-foreground">
              Focus: {unfoldedLabel}
            </span>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setUnfoldedNode(null)}
              className="h-6 border-0 px-1.5 text-xs"
            >
              Fold
            </Button>
          </div>
        )}

        {workingSetIds.size > 0 && (
          <div className="flex h-8 shrink-0 items-center gap-1 px-2">
            <span className="text-foreground tabular-nums">
              Pinned: {workingSetIds.size}
            </span>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={clearWorkingSet}
              className="h-6 border-0 px-1.5 text-xs"
            >
              Clear
            </Button>
          </div>
        )}

        {pulledProxyIds.length > 0 && (
          <div className="flex h-8 shrink-0 items-center gap-1 px-2">
            <span className="text-foreground tabular-nums">
              Proxies: {pulledProxyIds.length}
            </span>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={clearProxies}
              className="h-6 border-0 px-1.5 text-xs"
            >
              Retract
            </Button>
          </div>
        )}

        {activeLens && (
          <div className="flex h-8 shrink-0 items-center gap-1 px-2">
            <span className="text-foreground">
              Lens: {LENS_LABELS[activeLens]}
            </span>
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setActiveLens(null)}
              className="h-6 border-0 px-1.5 text-xs"
            >
              Clear
            </Button>
          </div>
        )}

        {activeCount > 1 && (
          <Button
            variant="ghost"
            size="small"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleClearAll}
            className={STRIP_BTN_CLASS}
          >
            Clear All (Esc)
          </Button>
        )}
      </div>

      {!onConfigurePivot && (
        <PivotConfigPopover
          open={pivotDialogOpen}
          onOpenChange={setPivotDialogOpen}
        />
      )}
    </>
  )
})
