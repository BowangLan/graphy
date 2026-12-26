import {
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
} from '../../components/ui/menu'
import { useExploreStore } from '../state/explore'
import { useGraph } from '../state/store'
import { getNodeTitle } from './copy'

type Props = {
  realNodeId: string
  onJumpToNode: (nodeId: string) => void
  onDismissProxy: (nodeId: string) => void
  onTrace: (nodeId: string, direction: 'upstream' | 'downstream') => void
}

/** Dedicated context menu for Telescope Pull proxy cards. */
export function ProxyContextMenuItems({
  realNodeId,
  onJumpToNode,
  onDismissProxy,
  onTrace,
}: Props) {
  const node = useGraph((graph) =>
    graph.document.nodes.find((candidate) => candidate.id === realNodeId),
  )
  const isPinned = useExploreStore((state) =>
    state.workingSetIds.has(realNodeId),
  )
  const proxyCount = useExploreStore((state) => state.pulledProxyIds.length)
  const togglePinNodes = useExploreStore((state) => state.togglePinNodes)
  const clearProxies = useExploreStore((state) => state.clearProxies)

  if (!node) return null

  return (
    <MenuGroup>
      <MenuGroupLabel className="max-w-56 truncate">
        Proxy · {getNodeTitle(node)}
      </MenuGroupLabel>
      <MenuItem onClick={() => onJumpToNode(realNodeId)}>
        Jump to Original Node
      </MenuItem>
      <MenuItem
        shortcut="P"
        onClick={() => togglePinNodes([realNodeId])}
      >
        {isPinned ? 'Unpin From Working Set' : 'Pin to Working Set'}
      </MenuItem>
      <MenuSeparator />
      <MenuItem onClick={() => onTrace(realNodeId, 'upstream')}>
        Trace Upstream
      </MenuItem>
      <MenuItem onClick={() => onTrace(realNodeId, 'downstream')}>
        Trace Downstream
      </MenuItem>
      <MenuSeparator />
      <MenuItem onClick={() => onDismissProxy(realNodeId)}>
        Dismiss Proxy
      </MenuItem>
      {proxyCount > 1 && (
        <MenuItem onClick={clearProxies}>Retract All Proxies</MenuItem>
      )}
    </MenuGroup>
  )
}
