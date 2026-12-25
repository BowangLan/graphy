import { memo } from 'react'
import { Button } from '../../components/ui/button'
import { ChevronDownIcon } from '../../components/ui/icons'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '../../components/ui/menu'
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

const DOCK_BTN_CLASS = 'h-8 border-0 px-2.5 text-xs'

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
  const toggleUnfoldedNode = useExploreStore(
    (state) => state.toggleUnfoldedNode,
  )
  const togglePinNodes = useExploreStore((state) => state.togglePinNodes)
  const openSummon = useExploreStore((state) => state.openSummon)

  if (!selection) return null

  if (selection.kind === 'edge') {
    const edge = edges.find((candidate) => candidate.id === selection.id)
    if (!edge) return null

    return (
      <div className={DOCK_CLASS} role="toolbar" aria-label="Edge Actions">
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => run(ops.reverseEdge(edge.id))}
          className={DOCK_BTN_CLASS}
        >
          Reverse Direction
        </Button>
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            run(ops.selectNodes([edge.from.nodeId, edge.to.nodeId]))
            onRevealNode(edge.from.nodeId)
          }}
          className={DOCK_BTN_CLASS}
        >
          Select Endpoints
        </Button>
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => run(ops.deleteSelection())}
          className="h-8 border-0 px-2.5 text-xs text-danger hover:bg-danger/10 hover:text-danger"
        >
          Delete
        </Button>
      </div>
    )
  }

  const ids = selection.ids
  if (ids.length === 0) return null

  const allPinned = ids.every((id) => workingSetIds.has(id))

  if (ids.length === 1) {
    const nodeId = ids[0]
    const isUnfolded = unfoldedNodeId === nodeId

    return (
      <div className={DOCK_CLASS} role="toolbar" aria-label="Node Actions">
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onExpandHops([nodeId], 1, 'in')}
          className={DOCK_BTN_CLASS}
        >
          ← In
        </Button>
        <HopsExpandPopover seedIds={[nodeId]} onExpandHops={onExpandHops} />
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onExpandHops([nodeId], 1, 'out')}
          className={DOCK_BTN_CLASS}
        >
          Out →
        </Button>
        <Menu>
          <MenuTrigger
            render={
              <Button
                variant="ghost"
                size="small"
                onMouseDown={(event) => event.preventDefault()}
                className="h-8 border-0 px-2 text-xs"
              />
            }
          >
            <span>Trace</span>
            <ChevronDownIcon width={11} height={11} />
          </MenuTrigger>
          <MenuContent side="top" align="center" sideOffset={8}>
            <MenuItem onClick={() => onTrace(nodeId, 'upstream')}>
              Trace Upstream
            </MenuItem>
            <MenuItem onClick={() => onTrace(nodeId, 'downstream')}>
              Trace Downstream
            </MenuItem>
          </MenuContent>
        </Menu>
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => toggleUnfoldedNode(nodeId)}
          className={
            isUnfolded
              ? 'h-8 border-0 bg-hover px-2.5 text-xs text-foreground'
              : DOCK_BTN_CLASS
          }
          title="Space"
        >
          {isUnfolded ? 'Fold' : 'Unfold'}
        </Button>
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() =>
            openSummon({ sourceId: nodeId, portId: 'right', direction: 'out' })
          }
          className={DOCK_BTN_CLASS}
          title="C"
        >
          Connect
        </Button>
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => togglePinNodes([nodeId])}
          className={
            allPinned
              ? 'h-8 border-0 bg-hover px-2.5 text-xs text-foreground'
              : DOCK_BTN_CLASS
          }
          title="P"
        >
          {allPinned ? 'Unpin' : 'Pin'}
        </Button>
      </div>
    )
  }

  if (ids.length === 2) {
    const [fromId, toId] = ids
    return (
      <div className={DOCK_CLASS} role="toolbar" aria-label="Pair Actions">
        <Button
          variant="primary"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onFindPaths(fromId, toId)}
          className="h-8 border-0 px-3 text-xs"
        >
          Find Paths
        </Button>
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onUnrollRibbon}
          className={DOCK_BTN_CLASS}
          title="U"
        >
          Unroll
        </Button>
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onCompare(ids)}
          className={DOCK_BTN_CLASS}
          title="M"
        >
          Compare
        </Button>
        <ConnectPairPopover fromId={fromId} toId={toId} />
        <BatchPropertyPopover nodeIds={ids} />
      </div>
    )
  }

  if (ids.length <= 5) {
    return (
      <div
        className={DOCK_CLASS}
        role="toolbar"
        aria-label="Multi-Selection Actions"
      >
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onCompare(ids)}
          className={DOCK_BTN_CLASS}
          title="M"
        >
          Compare
        </Button>
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onExpandHops(ids, 1, 'both')}
          className={DOCK_BTN_CLASS}
        >
          +1 Hop
        </Button>
        <BatchPropertyPopover nodeIds={ids} />
        <Button
          variant="ghost"
          size="small"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => togglePinNodes(ids)}
          className={
            allPinned
              ? 'h-8 border-0 bg-hover px-2.5 text-xs text-foreground'
              : DOCK_BTN_CLASS
          }
          title="P"
        >
          {allPinned ? 'Unpin' : 'Pin'}
        </Button>
      </div>
    )
  }

  return (
    <div
      className={DOCK_CLASS}
      role="toolbar"
      aria-label="Bulk Selection Actions"
    >
      <span className="flex h-8 items-center px-2.5 text-xs font-medium text-foreground tabular-nums">
        {ids.length} Selected
      </span>
      <Button
        variant="ghost"
        size="small"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onExpandHops(ids, 1, 'both')}
        className={DOCK_BTN_CLASS}
      >
        +1 Hop
      </Button>
      <BatchPropertyPopover nodeIds={ids} />
      <Button
        variant="ghost"
        size="small"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => togglePinNodes(ids)}
        className={
          allPinned
            ? 'h-8 border-0 bg-hover px-2.5 text-xs text-foreground'
            : DOCK_BTN_CLASS
        }
        title="P"
      >
        {allPinned ? 'Unpin' : 'Pin'}
      </Button>
    </div>
  )
})
