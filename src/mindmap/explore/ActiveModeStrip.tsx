import { MAX_HOPS_OPTIONS } from '../controls/options'
import { memo, useMemo } from 'react'
import { StripButton } from './StripButton'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { getNodeDisplayLabel } from '../../graph/queries'
import { getSelectedNodeIds } from '../../graph/state'
import { getActiveView, GRAPH_VIEW_ID, hasActiveViewFilter, useExploreStore } from '../state/explore'
import { useGraph } from '../state/store'
import { countRibbonPaths, LENS_LABELS } from './explore-helpers'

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

export type ActiveModeStripProps = {
  onToggleRibbonUnroll: () => void
  onApplyArrangePreview: () => void
  onCancelArrangePreview: () => void
  onRevealNode: (nodeId: string) => void
}

/** Floating top-center monochrome status strip for arrange previews, transient inspections, lenses, pins, proxies, and active Graph filter safety chips. */
export const ActiveModeStrip = memo(function ActiveModeStrip({
  onToggleRibbonUnroll,
  onApplyArrangePreview,
  onCancelArrangePreview,
  onRevealNode,
}: ActiveModeStripProps) {
  const document = useGraph((graph) => graph.document)
  const selection = useGraph((graph) => graph.selection)

  const activeView = useExploreStore(getActiveView)
  const activeInspection = useExploreStore((state) => state.activeInspection)
  const applyViewFilterInInspection = useExploreStore((state) => state.applyViewFilterInInspection)
  const arrangePreview = useExploreStore((state) => state.arrangePreview)
  const stageCount = useExploreStore((state) => state.stageCount)
  const activeLens = useExploreStore((state) => state.activeLens)
  const workingSetIds = useExploreStore((state) => state.workingSetIds)
  const pulledProxyIds = useExploreStore((state) => state.pulledProxyIds)
  const unfoldedNodeId = useExploreStore((state) => state.unfoldedNodeId)
  const hiddenTypes = useExploreStore((state) => state.hiddenTypes)
  const hiddenEdgeLabels = useExploreStore((state) => state.hiddenEdgeLabels)
  const hideUnconnectedByFilter = useExploreStore((state) => state.hideUnconnectedByFilter)
  const revealOverrideNodeIds = useExploreStore((state) => state.revealOverrideNodeIds)

  const {
    setInspection,
    stepRibbon,
    clearInspection,
    setApplyViewFilterInInspection,
    setActiveLens,
    clearWorkingSet,
    clearProxies,
    setUnfoldedNode,
    showAllTypes,
    showAllEdgeLabels,
    setHideUnconnectedByFilter,
    resetActiveViewFilters,
    revealNodesAcrossFilter,
  } = useExploreStore.getState()

  const returnLabel = activeView.id === GRAPH_VIEW_ID ? 'Graph' : activeView.name
  const viewHasFilters = hasActiveViewFilter(activeView.filter)
  const showGraphFilters = activeView.id === GRAPH_VIEW_ID && viewHasFilters

  const ribbonPathCount = useMemo(
    () =>
      countRibbonPaths(document, activeInspection, {
        applyViewFilterInInspection,
        hiddenTypes,
        hiddenEdgeLabels,
        revealOverrideNodeIds,
      }),
    [
      document,
      activeInspection,
      applyViewFilterInInspection,
      hiddenTypes,
      hiddenEdgeLabels,
      revealOverrideNodeIds,
    ],
  )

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

  const activeCount = [
    activeInspection,
    activeLens,
    workingSetIds.size,
    pulledProxyIds.length,
    unfoldedLabel !== null,
    showGraphFilters,
  ].filter(Boolean).length
  if (!activeCount && !arrangePreview && !stageCount && !hiddenSelectedIds.length) return null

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
            Preview: {arrangePreview.layout === 'cloud' ? 'Cloud' : 'Columns by Type'}
          </span>
          <StripButton variant="primary" onClick={() => onApplyArrangePreview()} className="px-2.5">
            Apply
          </StripButton>
          <StripButton onClick={onCancelArrangePreview}>Cancel (Esc)</StripButton>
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
                  prev?.kind === 'gravity' ? { ...prev, hopDepth: Number(val) as 0 | 1 | 2 | 3 } : prev,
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
                setInspection((prev) => (prev?.kind === 'gravity' ? { ...prev, direction } : prev))
              }
              className="flex items-center gap-0.5"
              optionClassName="h-6 px-1.5 text-xs"
            />
          </div>
          <StripButton onClick={clearInspection}>Esc → {returnLabel}</StripButton>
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
              options={MAX_HOPS_OPTIONS}
              value={String(activeInspection.depth) as '1' | '2'}
              onValueChange={(val) =>
                setInspection((prev) =>
                  prev?.kind === 'compare' ? { ...prev, depth: val === '2' ? 2 : 1 } : prev,
                )
              }
              className="flex items-center gap-0.5"
              optionClassName="h-6 px-1.5 text-xs"
            />
          </div>
          <StripButton onClick={clearInspection}>Esc → {returnLabel}</StripButton>
        </>
      )}

      {activeInspection?.kind === 'ribbon' && (
        <>
          {activeInspection.mode === 'paths' ? (
            <div className="flex h-8 shrink-0 items-center gap-0.5 px-1.5">
              <StripButton
                aria-label="Previous Path"
                disabled={ribbonPathCount <= 1}
                onClick={() => stepRibbon(-1, ribbonPathCount)}
                className="h-6 border-0 px-1.5 text-xs"
              >
                &lt;
              </StripButton>
              <span className="px-1 font-medium text-foreground tabular-nums">
                {ribbonPathCount > 0
                  ? `Path ${Math.min(activeInspection.activePathIndex + 1, ribbonPathCount)} / ${ribbonPathCount}`
                  : 'No Paths'}
              </span>
              <StripButton
                aria-label="Next Path"
                disabled={ribbonPathCount <= 1}
                onClick={() => stepRibbon(1, ribbonPathCount)}
                className="h-6 border-0 px-1.5 text-xs"
              >
                &gt;
              </StripButton>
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
            <StripButton
              onClick={() =>
                setInspection((prev) =>
                  prev?.kind === 'ribbon' ? { ...prev, showAllPaths: !prev.showAllPaths } : prev,
                )
              }
              active={activeInspection.showAllPaths}
            >
              All Paths
            </StripButton>
          )}

          <StripButton onClick={onToggleRibbonUnroll} active={activeInspection.isUnrolled}>
            {activeInspection.isUnrolled ? 'Fold (U)' : 'Unroll (U)'}
          </StripButton>

          {applyViewFilterInInspection ? (
            <StripButton
              title="Active view filters applied. Click to switch back to Full Graph."
              onClick={() => setApplyViewFilterInInspection(false)}
              className="bg-hover text-foreground"
            >
              View Filtered
            </StripButton>
          ) : viewHasFilters ? (
            <StripButton
              title="Showing Full Graph for safety. Click to apply active view filter."
              onClick={() => setApplyViewFilterInInspection(true)}
              className="text-foreground"
            >
              Full Graph
            </StripButton>
          ) : (
            <span className="flex h-8 shrink-0 items-center px-2 text-muted">Full Graph</span>
          )}

          <StripButton onClick={clearInspection}>Esc → {returnLabel}</StripButton>
        </>
      )}

      {activeInspection?.kind === 'corral' && (
        <>
          <span className="flex h-8 shrink-0 items-center px-2.5 font-medium text-foreground">Hygiene Corral</span>
          <div className="flex h-8 shrink-0 items-center px-1.5">
            <ChoiceGroup
              label={<span className="sr-only">Hygiene Category</span>}
              options={CORRAL_TAB_OPTIONS}
              value={activeInspection.tab === 'broken' ? 'broken' : 'missing'}
              onValueChange={(tab) => setInspection((prev) => (prev?.kind === 'corral' ? { ...prev, tab } : prev))}
              className="flex items-center gap-0.5"
              optionClassName="h-6 px-2 text-xs"
            />
          </div>
          <StripButton onClick={clearInspection}>Close (Esc)</StripButton>
        </>
      )}

      {stageCount && (
        <span className="flex h-8 shrink-0 items-center px-2.5 text-muted tabular-nums">
          {stageCount.shown} of {stageCount.total} shown
        </span>
      )}

      {unfoldedLabel && (
        <div className="flex h-8 shrink-0 items-center gap-1 px-2">
          <span className="max-w-32 truncate text-foreground">Focus: {unfoldedLabel}</span>
          <StripButton onClick={() => setUnfoldedNode(null)} className="h-6 border-0 px-1.5 text-xs">
            Fold
          </StripButton>
        </div>
      )}

      {workingSetIds.size > 0 && (
        <div className="flex h-8 shrink-0 items-center gap-1 px-2">
          <span className="text-foreground tabular-nums">Pinned: {workingSetIds.size}</span>
          <StripButton onClick={clearWorkingSet} className="h-6 border-0 px-1.5 text-xs">
            Clear
          </StripButton>
        </div>
      )}

      {pulledProxyIds.length > 0 && (
        <div className="flex h-8 shrink-0 items-center gap-1 px-2">
          <span className="text-foreground tabular-nums">Proxies: {pulledProxyIds.length}</span>
          <StripButton onClick={clearProxies} className="h-6 border-0 px-1.5 text-xs">
            Retract
          </StripButton>
        </div>
      )}

      {activeLens && (
        <div className="flex h-8 shrink-0 items-center gap-1 px-2">
          <span className="text-foreground">Lens: {LENS_LABELS[activeLens]}</span>
          <StripButton onClick={() => setActiveLens(null)} className="h-6 border-0 px-1.5 text-xs">
            Clear
          </StripButton>
        </div>
      )}

      {showGraphFilters && hiddenTypes.size > 0 && (
        <StripButton onClick={showAllTypes} className="text-foreground tabular-nums">
          {hiddenTypes.size === 1 ? '1 Type Hidden' : `${hiddenTypes.size} Types Hidden`} ×
        </StripButton>
      )}

      {showGraphFilters && hiddenEdgeLabels.size > 0 && (
        <StripButton onClick={showAllEdgeLabels} className="text-foreground tabular-nums">
          {visibleVerbCount === 1
            ? `${soleVerb} Only`
            : hiddenEdgeLabels.size === 1
              ? '1 Relation Hidden'
              : `${hiddenEdgeLabels.size} Relations Hidden`}{' '}
          ×
        </StripButton>
      )}

      {showGraphFilters && hideUnconnectedByFilter && (
        <StripButton onClick={() => setHideUnconnectedByFilter(false)} className="text-foreground">
          Hide Unconnected ×
        </StripButton>
      )}

      {hiddenSelectedIds.length > 0 && (
        <StripButton
          onClick={() => {
            revealNodesAcrossFilter(hiddenSelectedIds)
            onRevealNode(hiddenSelectedIds[0])
          }}
          className="text-foreground"
        >
          Reveal Selected
        </StripButton>
      )}

      {activeCount > 1 && <StripButton onClick={handleClearAll}>Clear All (Esc)</StripButton>}
    </div>
  )
})
