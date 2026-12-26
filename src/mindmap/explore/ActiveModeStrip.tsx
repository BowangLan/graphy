import { memo, useMemo } from 'react'
import { Button } from '../../components/ui/button'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { cn } from '../../components/ui/cn'
import { findAllSimplePaths, getNodeDisplayLabel } from '../../graph/queries'
import { getSelectedNodeIds } from '../../graph/state'
import {
  getActiveView,
  GRAPH_VIEW_ID,
  hasActiveViewFilter,
  useExploreStore,
} from '../state/explore'
import { useGraph } from '../state/store'
import { LENS_LABELS } from './explore-helpers'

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
  value: 'missing' | 'broken'
  label: string
}[] = [
  { value: 'missing', label: 'Attributes' },
  { value: 'broken', label: 'Broken & Orphans' },
]

const COMPARE_DEPTH_OPTIONS: readonly { value: '1' | '2'; label: string }[] = [
  { value: '1', label: '1 Hop' },
  { value: '2', label: '2 Hops' },
]

export type ActiveModeStripProps = {
  onConfigurePivot?: () => void
  onToggleRibbonUnroll?: () => void
  onApplyArrangePreview?: () => void
  onCancelArrangePreview?: () => void
  onRevealNode?: (nodeId: string) => void
}

const STRIP_BTN_CLASS = 'h-8 border-0 px-2 text-xs'

/** Floating top-center monochrome status strip for arrange previews, transient inspections, lenses, pins, proxies, and active Graph filter safety chips. */
export const ActiveModeStrip = memo(function ActiveModeStrip({
  onToggleRibbonUnroll,
  onApplyArrangePreview,
  onCancelArrangePreview,
  onRevealNode,
}: ActiveModeStripProps) {
  const document = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)

  const views = useExploreStore((state) => state.views)
  const activeViewId = useExploreStore((state) => state.activeViewId)
  const activeInspection = useExploreStore((state) => state.activeInspection)
  const applyViewFilterInInspection = useExploreStore(
    (state) => state.applyViewFilterInInspection,
  )
  const arrangePreview = useExploreStore((state) => state.arrangePreview)
  const activeLens = useExploreStore((state) => state.activeLens)
  const workingSetIds = useExploreStore((state) => state.workingSetIds)
  const pulledProxyIds = useExploreStore((state) => state.pulledProxyIds)
  const unfoldedNodeId = useExploreStore((state) => state.unfoldedNodeId)
  const hiddenTypes = useExploreStore((state) => state.hiddenTypes)
  const hiddenEdgeLabels = useExploreStore((state) => state.hiddenEdgeLabels)
  const hideUnconnectedByFilter = useExploreStore(
    (state) => state.hideUnconnectedByFilter,
  )
  const revealOverrideNodeIds = useExploreStore(
    (state) => state.revealOverrideNodeIds,
  )

  const setInspection = useExploreStore((state) => state.setInspection)
  const clearInspection = useExploreStore((state) => state.clearInspection)
  const setApplyViewFilterInInspection = useExploreStore(
    (state) => state.setApplyViewFilterInInspection,
  )
  const setArrangePreview = useExploreStore((state) => state.setArrangePreview)
  const setActiveLens = useExploreStore((state) => state.setActiveLens)
  const clearWorkingSet = useExploreStore((state) => state.clearWorkingSet)
  const clearProxies = useExploreStore((state) => state.clearProxies)
  const setUnfoldedNode = useExploreStore((state) => state.setUnfoldedNode)
  const showAllTypes = useExploreStore((state) => state.showAllTypes)
  const showAllEdgeLabels = useExploreStore((state) => state.showAllEdgeLabels)
  const setHideUnconnectedByFilter = useExploreStore(
    (state) => state.setHideUnconnectedByFilter,
  )
  const resetActiveViewFilters = useExploreStore(
    (state) => state.resetActiveViewFilters,
  )
  const revealNodesAcrossFilter = useExploreStore(
    (state) => state.revealNodesAcrossFilter,
  )

  const activeView = useMemo(
    () => getActiveView({ views, activeViewId }),
    [views, activeViewId],
  )
  const returnLabel =
    activeView.id === GRAPH_VIEW_ID ? 'Graph' : activeView.name
  const viewHasFilters = hasActiveViewFilter(activeView.filter)
  const showGraphFilters = activeView.id === GRAPH_VIEW_ID && viewHasFilters

  const ribbonPathCount = useMemo(() => {
    if (
      activeInspection?.kind !== 'ribbon' ||
      activeInspection.mode !== 'paths' ||
      activeInspection.seedIds.length < 2
    ) {
      return 0
    }
    const docForPaths =
      applyViewFilterInInspection &&
      (hiddenTypes.size > 0 || hiddenEdgeLabels.size > 0)
        ? {
            ...document,
            nodes: document.nodes.filter(
              (node) =>
                !hiddenTypes.has(node.type) ||
                revealOverrideNodeIds.has(node.id),
            ),
            edges: document.edges.filter(
              (edge) => !hiddenEdgeLabels.has(edge.label ?? ''),
            ),
          }
        : document
    return findAllSimplePaths(
      docForPaths,
      activeInspection.seedIds[0],
      activeInspection.seedIds[1],
      {
        maxHops: activeInspection.maxHops,
        directed: activeInspection.directed,
      },
    ).length
  }, [
    document,
    activeInspection,
    applyViewFilterInInspection,
    hiddenTypes,
    hiddenEdgeLabels,
    revealOverrideNodeIds,
  ])

  const unfoldedLabel = useMemo(() => {
    if (!unfoldedNodeId) return null
    const node = document.nodes.find((n) => n.id === unfoldedNodeId)
    return node ? getNodeDisplayLabel(node) || 'Untitled' : null
  }, [document.nodes, unfoldedNodeId])

  const { visibleVerbCount, soleVerb } = useMemo(() => {
    if (hiddenEdgeLabels.size === 0) {
      return { visibleVerbCount: 0, soleVerb: '' }
    }
    const allLabels = new Set<string>()
    for (const edge of document.edges) {
      allLabels.add(edge.label ?? '')
    }
    const visible: string[] = []
    for (const label of allLabels) {
      if (!hiddenEdgeLabels.has(label)) visible.push(label)
    }
    return {
      visibleVerbCount: visible.length,
      soleVerb: visible.length === 1 ? visible[0] || 'Unlabeled' : '',
    }
  }, [document.edges, hiddenEdgeLabels])

  const hiddenSelectedIds = useMemo(() => {
    if (hiddenTypes.size === 0) return []
    if (activeInspection?.kind === 'ribbon' && !applyViewFilterInInspection) {
      return []
    }
    const selectedIds = getSelectedNodeIds(selection)
    if (selectedIds.length === 0) return []
    const hidden: string[] = []
    for (const id of selectedIds) {
      if (revealOverrideNodeIds.has(id)) continue
      const node = document.nodes.find((candidate) => candidate.id === id)
      if (node && hiddenTypes.has(node.type)) {
        hidden.push(id)
      }
    }
    return hidden
  }, [
    document.nodes,
    selection,
    hiddenTypes,
    revealOverrideNodeIds,
    activeInspection?.kind,
    applyViewFilterInInspection,
  ])

  const hasAnyActive =
    arrangePreview !== null ||
    activeInspection !== null ||
    activeLens !== null ||
    workingSetIds.size > 0 ||
    pulledProxyIds.length > 0 ||
    unfoldedLabel !== null ||
    showGraphFilters ||
    hiddenSelectedIds.length > 0

  if (!hasAnyActive) return null

  const activeCount =
    Number(activeInspection !== null) +
    Number(activeLens !== null) +
    Number(workingSetIds.size > 0) +
    Number(pulledProxyIds.length > 0) +
    Number(unfoldedLabel !== null) +
    Number(showGraphFilters)

  const handleClearAll = () => {
    clearInspection()
    setActiveLens(null)
    clearWorkingSet()
    clearProxies()
    setUnfoldedNode(null)
    if (showGraphFilters) {
      resetActiveViewFilters()
    }
  }

  return (
    <div
      role="region"
      aria-label="Active Exploration Status"
      className="fixed top-14 left-1/2 z-10 flex h-8 max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center divide-x divide-border overflow-x-auto border border-border bg-surface text-xs"
    >
      {arrangePreview !== null && (
        <>
          <span className="flex h-8 shrink-0 items-center px-2.5 font-medium text-foreground">
            Preview:{' '}
            {arrangePreview.layout === 'cloud' ? 'Cloud' : 'Columns by Type'}
          </span>
          <Button
            variant="primary"
            size="small"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onApplyArrangePreview?.()}
            className="h-8 border-0 px-2.5 text-xs"
          >
            Apply
          </Button>
          <Button
            variant="ghost"
            size="small"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (onCancelArrangePreview) {
                onCancelArrangePreview()
              } else {
                setArrangePreview(null)
              }
            }}
            className={STRIP_BTN_CLASS}
          >
            Cancel (Esc)
          </Button>
        </>
      )}

      {activeInspection?.kind === 'gravity' && (
        <>
          <span className="flex h-8 max-w-44 shrink-0 items-center truncate px-2.5 font-medium text-foreground">
            Gravity: {activeInspection.query}
          </span>
          <div className="flex h-8 shrink-0 items-center px-1.5">
            <ChoiceGroup
              label={<span className="sr-only">Hop Depth</span>}
              options={GRAVITY_HOP_OPTIONS}
              value={String(activeInspection.hopDepth) as '0' | '1' | '2' | '3'}
              onValueChange={(val) =>
                setInspection((prev) =>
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
              value={activeInspection.direction}
              onValueChange={(direction) =>
                setInspection((prev) =>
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
            onClick={clearInspection}
            className={STRIP_BTN_CLASS}
          >
            Esc → {returnLabel}
          </Button>
        </>
      )}

      {activeInspection?.kind === 'compare' && (
        <>
          <span className="flex h-8 shrink-0 items-center px-2.5 font-medium text-foreground tabular-nums">
            Compare: {activeInspection.nodeIds.length} Nodes
          </span>
          <div className="flex h-8 shrink-0 items-center px-1.5">
            <ChoiceGroup
              label={<span className="sr-only">Compare Depth</span>}
              options={COMPARE_DEPTH_OPTIONS}
              value={String(activeInspection.depth) as '1' | '2'}
              onValueChange={(val) =>
                setInspection((prev) =>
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
              setInspection((prev) =>
                prev?.kind === 'compare'
                  ? { ...prev, hideUnrelated: !prev.hideUnrelated }
                  : prev,
              )
            }
            className={cn(
              STRIP_BTN_CLASS,
              activeInspection.hideUnrelated && 'bg-hover text-foreground',
            )}
          >
            Hide Unrelated
          </Button>
          <Button
            variant="ghost"
            size="small"
            onMouseDown={(event) => event.preventDefault()}
            onClick={clearInspection}
            className={STRIP_BTN_CLASS}
          >
            Esc → {returnLabel}
          </Button>
        </>
      )}

      {activeInspection?.kind === 'ribbon' && (
        <>
          {activeInspection.mode === 'paths' ? (
            <div className="flex h-8 shrink-0 items-center gap-0.5 px-1.5">
              <Button
                variant="ghost"
                size="small"
                aria-label="Previous Path"
                disabled={ribbonPathCount <= 1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() =>
                  setInspection((prev) =>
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
                  ? `Path ${Math.min(activeInspection.activePathIndex + 1, ribbonPathCount)} / ${ribbonPathCount}`
                  : 'No Paths'}
              </span>
              <Button
                variant="ghost"
                size="small"
                aria-label="Next Path"
                disabled={ribbonPathCount <= 1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() =>
                  setInspection((prev) =>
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
              {activeInspection.direction === 'upstream'
                ? 'Upstream'
                : activeInspection.direction === 'downstream'
                  ? 'Downstream'
                  : 'Both'}
            </span>
          )}

          {activeInspection.mode === 'paths' && (
            <Button
              variant="ghost"
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() =>
                setInspection((prev) =>
                  prev?.kind === 'ribbon'
                    ? { ...prev, showAllPaths: !prev.showAllPaths }
                    : prev,
                )
              }
              className={cn(
                STRIP_BTN_CLASS,
                activeInspection.showAllPaths && 'bg-hover text-foreground',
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
                setInspection((prev) =>
                  prev?.kind === 'ribbon'
                    ? { ...prev, isUnrolled: !prev.isUnrolled }
                    : prev,
                )
              }
            }}
            className={cn(
              STRIP_BTN_CLASS,
              activeInspection.isUnrolled && 'bg-hover text-foreground',
            )}
          >
            {activeInspection.isUnrolled ? 'Fold (U)' : 'Unroll (U)'}
          </Button>

          {applyViewFilterInInspection ? (
            <Button
              variant="ghost"
              size="small"
              title="Active view filters applied. Click to switch back to Full Graph."
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setApplyViewFilterInInspection(false)}
              className={cn(STRIP_BTN_CLASS, 'bg-hover text-foreground')}
            >
              View Filtered
            </Button>
          ) : viewHasFilters ? (
            <Button
              variant="ghost"
              size="small"
              title="Showing Full Graph for safety. Click to apply active view filter."
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setApplyViewFilterInInspection(true)}
              className={cn(STRIP_BTN_CLASS, 'text-foreground')}
            >
              Full Graph
            </Button>
          ) : (
            <span className="flex h-8 shrink-0 items-center px-2 text-muted">
              Full Graph
            </span>
          )}

          <Button
            variant="ghost"
            size="small"
            onMouseDown={(event) => event.preventDefault()}
            onClick={clearInspection}
            className={STRIP_BTN_CLASS}
          >
            Esc → {returnLabel}
          </Button>
        </>
      )}

      {activeInspection?.kind === 'corral' && (
        <>
          <span className="flex h-8 shrink-0 items-center px-2.5 font-medium text-foreground">
            Hygiene Corral
          </span>
          <div className="flex h-8 shrink-0 items-center px-1.5">
            <ChoiceGroup
              label={<span className="sr-only">Hygiene Category</span>}
              options={CORRAL_TAB_OPTIONS}
              value={
                activeInspection.tab === 'broken' ? 'broken' : 'missing'
              }
              onValueChange={(tab) =>
                setInspection((prev) =>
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
            onClick={clearInspection}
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

      {showGraphFilters && hiddenTypes.size > 0 && (
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={showAllTypes}
          className={cn(STRIP_BTN_CLASS, 'text-foreground tabular-nums')}
        >
          {hiddenTypes.size === 1
            ? '1 Type Hidden'
            : `${hiddenTypes.size} Types Hidden`}{' '}
          ×
        </Button>
      )}

      {showGraphFilters && hiddenEdgeLabels.size > 0 && (
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={showAllEdgeLabels}
          className={cn(STRIP_BTN_CLASS, 'text-foreground tabular-nums')}
        >
          {visibleVerbCount === 1
            ? `${soleVerb} Only`
            : hiddenEdgeLabels.size === 1
              ? '1 Relation Hidden'
              : `${hiddenEdgeLabels.size} Relations Hidden`}{' '}
          ×
        </Button>
      )}

      {showGraphFilters && hideUnconnectedByFilter && (
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setHideUnconnectedByFilter(false)}
          className={cn(STRIP_BTN_CLASS, 'text-foreground')}
        >
          Hide Unconnected ×
        </Button>
      )}

      {hiddenSelectedIds.length > 0 && (
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            revealNodesAcrossFilter(hiddenSelectedIds)
            onRevealNode?.(hiddenSelectedIds[0])
          }}
          className={cn(STRIP_BTN_CLASS, 'text-foreground')}
        >
          Reveal Selected
        </Button>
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
  )
})
