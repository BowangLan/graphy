import { memo } from 'react'
import { StripButton } from './StripButton'
import { ChevronDownIcon } from '../../components/ui/icons'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../../components/ui/menu'
import * as ops from '../../graph/operations'
import { useExploreStore } from '../state/explore'
import { useGraph, useRun } from '../state/store'
import { BatchPropertyPopover } from './BatchPropertyPopover'
import { ConnectPairPopover } from './ConnectPairPopover'
import { HopsExpandPopover } from './HopsExpandPopover'

export type SelectionDockProps = {
  onRevealNode: (id: string) => void
  onTrace: (nodeId: string, direction: 'upstream' | 'downstream') => void
  onFindPaths: (fromId: string, toId: string) => void
  onUnrollRibbon: () => void
  onCompare: (nodeIds: readonly string[]) => void
  onExpandHops: (
    seedIds: readonly string[],
    hops: 1 | 2 | 3,
    direction: 'in' | 'out' | 'both',
    verbs?: readonly string[],
  ) => void
}

const DOCK_CLASS =
  'fixed bottom-4 left-1/2 -translate-x-1/2 z-10 h-8 bg-surface border border-border divide-x divide-border flex items-center'

/** Floating bottom-center contextual action dock mounted only when selection is non-empty. */
export const SelectionDock = memo(function SelectionDock({
  onRevealNode,
  onTrace,
  onFindPaths,
  onUnrollRibbon,
  onCompare,
  onExpandHops,
}: SelectionDockProps) {
  const selection = useGraph((graph) => graph.selection)
  const edges = useGraph((graph) => graph.document.edges)
  const run = useRun()

  const unfoldedNodeId = useExploreStore((state) => state.unfoldedNodeId)
  const workingSetIds = useExploreStore((state) => state.workingSetIds)
  const { toggleUnfoldedNode, togglePinNodes, openSummon } = useExploreStore.getState()

  if (!selection) return null

  if (selection.kind === 'edge') {
    const edge = edges.find((candidate) => candidate.id === selection.id)
    if (!edge) return null

    return (
      <div className={DOCK_CLASS} role="toolbar" aria-label="Edge Actions">
        <StripButton onClick={() => run(ops.reverseEdge(edge.id))} className="px-2.5">
          Reverse Direction
        </StripButton>
        <StripButton
          onClick={() => {
            run(ops.selectNodes([edge.from.nodeId, edge.to.nodeId]))
            onRevealNode(edge.from.nodeId)
          }}
          className="px-2.5"
        >
          Select Endpoints
        </StripButton>
        <StripButton
          onClick={() => run(ops.deleteSelection())}
          className="px-2.5 text-danger hover:bg-danger/10 hover:text-danger"
        >
          Delete
        </StripButton>
      </div>
    )
  }

  const ids = selection.ids
  if (ids.length === 0) return null

  const allPinned = ids.every((id) => workingSetIds.has(id))

  const pin = (
    <StripButton active={allPinned} className="px-2.5" onClick={() => togglePinNodes(ids)} title="P">
      {allPinned ? 'Unpin' : 'Pin'}
    </StripButton>
  )

  if (ids.length === 1) {
    const nodeId = ids[0]
    const isUnfolded = unfoldedNodeId === nodeId

    return (
      <div className={DOCK_CLASS} role="toolbar" aria-label="Node Actions">
        <StripButton onClick={() => onExpandHops([nodeId], 1, 'in')} className="px-2.5">
          ← In
        </StripButton>
        <HopsExpandPopover seedIds={[nodeId]} onExpandHops={onExpandHops} />
        <StripButton onClick={() => onExpandHops([nodeId], 1, 'out')} className="px-2.5">
          Out →
        </StripButton>
        <Menu>
          <MenuTrigger render={<StripButton />}>
            <span>Trace</span>
            <ChevronDownIcon width={11} height={11} />
          </MenuTrigger>
          <MenuContent side="top" align="center" sideOffset={8}>
            <MenuItem onClick={() => onTrace(nodeId, 'upstream')}>Trace Upstream</MenuItem>
            <MenuItem onClick={() => onTrace(nodeId, 'downstream')}>Trace Downstream</MenuItem>
          </MenuContent>
        </Menu>
        <StripButton
          onClick={() => toggleUnfoldedNode(nodeId)}
          active={isUnfolded}
          className="px-2.5"
          title="Space"
        >
          {isUnfolded ? 'Fold' : 'Unfold'}
        </StripButton>
        <StripButton
          onClick={() => openSummon({ sourceId: nodeId, portId: 'right', direction: 'out' })}
          className="px-2.5"
          title="C"
        >
          Connect
        </StripButton>
        {pin}
      </div>
    )
  }

  const pair = ids.length === 2
  const bulk = ids.length > 5
  const label = pair ? 'Pair Actions' : bulk ? 'Bulk Selection Actions' : 'Multi-Selection Actions'
  return (
    <div className={DOCK_CLASS} role="toolbar" aria-label={label}>
      {pair && (
        <>
          <StripButton variant="primary" className="px-3" onClick={() => onFindPaths(ids[0], ids[1])}>
            Find Paths
          </StripButton>
          <StripButton className="px-2.5" onClick={onUnrollRibbon} title="U">
            Unroll
          </StripButton>
        </>
      )}
      {bulk ? (
        <span className="flex h-8 items-center px-2.5 text-xs font-medium text-foreground tabular-nums">
          {ids.length} Selected
        </span>
      ) : (
        <StripButton className="px-2.5" onClick={() => onCompare(ids)} title="M">
          Compare
        </StripButton>
      )}
      {pair ? (
        <ConnectPairPopover fromId={ids[0]} toId={ids[1]} />
      ) : (
        <StripButton className="px-2.5" onClick={() => onExpandHops(ids, 1, 'both')}>
          +1 Hop
        </StripButton>
      )}
      <BatchPropertyPopover nodeIds={ids} />
      {!pair && pin}
    </div>
  )
})
