import { MAX_HOPS_OPTIONS, choices } from '../controls/options'
import { memo, useMemo } from 'react'
import { StripButton } from './StripButton'
import { ChoiceGroup } from '../../components/ui/choice-group'
import { getNodeDisplayLabel } from '../../graph/queries'
import { getSelectedNodeIds } from '../../graph/state'
import { getActiveView, GRAPH_VIEW_ID, hasActiveViewFilter, useExploreStore } from '../state/explore'
import { useGraph } from '../state/store'
import { countRibbonPaths, LENS_LABELS } from './explore-helpers'

const GRAVITY_HOP_OPTIONS = choices({ '0': '0', '1': '1', '2': '2', '3': '3' })

const GRAVITY_DIR_OPTIONS = choices({ in: 'In', both: 'Both', out: 'Out' })

const CORRAL_TAB_OPTIONS = choices({ missing: 'Attributes', broken: 'Broken & Orphans' })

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
  const { hiddenTypes, hiddenEdgeLabels, hideUnconnectedByFilter } = activeView.filter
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
        ...activeView.filter,
        applyViewFilterInInspection,
        revealOverrideNodeIds,
      }),
    [document, activeInspection, activeView.filter, applyViewFilterInInspection, revealOverrideNodeIds],
  )

  const unfoldedLabel = useMemo(() => {
    if (!unfoldedNodeId) return null
    const node = document.nodes.find((n) => n.id === unfoldedNodeId)
    return node ? getNodeDisplayLabel(node) || 'Untitled' : null
  }, [document.nodes, unfoldedNodeId])

  const visibleVerbs = useMemo(() => {
    if (!hiddenEdgeLabels.size) return []
    const verbs = new Set(document.edges.map((edge) => edge.label ?? ''))
    return [...verbs].filter((verb) => !hiddenEdgeLabels.has(verb))
  }, [document.edges, hiddenEdgeLabels])

  const ignoreFilter = activeInspection?.kind === 'ribbon' && !applyViewFilterInInspection
  const hiddenSelectedIds = useMemo(() => {
    if (!hiddenTypes.size || ignoreFilter) return []
    const selected = getSelectedNodeIds(selection)
    if (!selected.length) return []
    const hidden = new Set<string>()
    for (const node of document.nodes) {
      if (hiddenTypes.has(node.type)) hidden.add(node.id)
    }
    return selected.filter((id) => hidden.has(id) && !revealOverrideNodeIds.has(id))
  }, [document.nodes, selection, hiddenTypes, revealOverrideNodeIds, ignoreFilter])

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
          <StripButton variant="primary" onClick={onApplyArrangePreview} className="px-2.5">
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
        </>
      )}

      {activeInspection && (
        <StripButton onClick={clearInspection}>
          {activeInspection.kind === 'corral' ? 'Close (Esc)' : `Esc → ${returnLabel}`}
        </StripButton>
      )}

      {stageCount && (
        <span className="flex h-8 shrink-0 items-center px-2.5 text-muted tabular-nums">
          {stageCount.shown} of {stageCount.total} shown
        </span>
      )}

      {unfoldedLabel && (
        <StatusAction
          label={`Focus: ${unfoldedLabel}`}
          action="Fold"
          onClick={() => setUnfoldedNode(null)}
          truncate
        />
      )}
      {workingSetIds.size > 0 && (
        <StatusAction label={`Pinned: ${workingSetIds.size}`} onClick={clearWorkingSet} />
      )}
      {pulledProxyIds.length > 0 && (
        <StatusAction label={`Proxies: ${pulledProxyIds.length}`} action="Retract" onClick={clearProxies} />
      )}
      {activeLens && (
        <StatusAction label={`Lens: ${LENS_LABELS[activeLens]}`} onClick={() => setActiveLens(null)} />
      )}

      {showGraphFilters && hiddenTypes.size > 0 && (
        <StripButton onClick={showAllTypes} className="text-foreground tabular-nums">
          {hiddenTypes.size === 1 ? '1 Type Hidden' : `${hiddenTypes.size} Types Hidden`} ×
        </StripButton>
      )}

      {showGraphFilters && hiddenEdgeLabels.size > 0 && (
        <StripButton onClick={showAllEdgeLabels} className="text-foreground tabular-nums">
          {visibleVerbs.length === 1
            ? `${visibleVerbs[0] || 'Unlabeled'} Only`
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

type StatusActionProps = { label: string; action?: string; onClick: () => void; truncate?: boolean }

function StatusAction({ label, action = 'Clear', onClick, truncate }: StatusActionProps) {
  return (
    <div className="flex h-8 shrink-0 items-center gap-1 px-2">
      <span className={truncate ? 'max-w-32 truncate text-foreground' : 'text-foreground tabular-nums'}>
        {label}
      </span>
      <StripButton onClick={onClick} className="h-6 border-0 px-1.5 text-xs">
        {action}
      </StripButton>
    </div>
  )
}
