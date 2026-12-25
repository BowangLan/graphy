import { memo, useEffect, useMemo } from 'react'
import { evaluateRollup, type RollupSpec } from '../../../graph/queries'
import { useExploreStore } from '../../state/explore'
import { useGraph } from '../../state/store'

type Props = {
  nodeId: string
  spec: RollupSpec
  width: number
}

/** Sheet rollup cell that fires Live Provenance Beams on hover and pins contributing targets on click. */
export const SheetRollupCell = memo(function SheetRollupCell({
  nodeId,
  spec,
  width,
}: Props) {
  const document = useGraph((graph) => graph.document)

  const result = useMemo(
    () => evaluateRollup(document, nodeId, spec),
    [document, nodeId, spec],
  )

  useEffect(() => {
    return () => {
      const current = useExploreStore.getState().hoveredProvenance
      if (current && current.pathNodeIds === result.pathNodeIds) {
        useExploreStore.getState().setHoveredProvenance(null)
      }
    }
  }, [result.pathNodeIds])

  const hasTargets = result.targetIds.size > 0
  const count = result.targetIds.size
  const tooltip = hasTargets
    ? `${spec.label}: ${result.formatted} (${count} ${count === 1 ? 'node' : 'nodes'} — click to pin)`
    : `${spec.label}: no matching nodes`

  const handlePointerEnter = () => {
    if (result.pathNodeIds.size === 0 && result.pathEdgeIds.size === 0) return
    useExploreStore.getState().setHoveredProvenance({
      pathNodeIds: result.pathNodeIds,
      pathEdgeIds: result.pathEdgeIds,
      badges: result.perTargetContribution,
    })
  }

  const handlePointerLeave = () => {
    useExploreStore.getState().setHoveredProvenance(null)
  }

  const handleClick = () => {
    if (!hasTargets) return
    useExploreStore.getState().togglePinNodes([...result.targetIds])
  }

  return (
    <button
      type="button"
      data-canvas-interactive=""
      title={tooltip}
      aria-label={`${spec.label}: ${result.formatted}`}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onClick={handleClick}
      style={{ width }}
      className="flex h-9 shrink-0 items-center justify-end bg-background px-2.5 text-right text-sm text-foreground tabular-nums transition-colors hover:bg-hover"
    >
      <span className={result.formatted === '—' ? 'text-muted' : 'truncate'}>
        {result.formatted}
      </span>
    </button>
  )
})
