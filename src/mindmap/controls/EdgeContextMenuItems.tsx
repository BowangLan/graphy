import type { CanvasContextMenuProps } from './CanvasContextMenu'
import { EDGE_SHAPE_OPTIONS } from './options'
import { RadioSubmenu } from './Submenu'
import { MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator } from '../../components/ui/menu'
import * as ops from '../../graph/operations'
import { useExploreStore } from '../state/explore'
import { useSettings } from '../state/settings'
import { useGraph, useRun } from '../state/store'
import { copyToClipboard, getNodeTitle } from './copy'
import { DEL_KEY } from './types'

function truncate(text: string, max = 18): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

type Props = Pick<CanvasContextMenuProps, 'onEditEdgeLabel' | 'onRevealNode' | 'onFitNodes'> & {
  edgeId: string
  anchorPoint: { x: number; y: number }
}

/** Edge Level 2 context menu items. */
export function EdgeContextMenuItems({ edgeId, anchorPoint, onEditEdgeLabel, onRevealNode, onFitNodes }: Props) {
  const run = useRun()
  const document = useGraph((graph) => graph.document)
  const edgeType = useSettings((settings) => settings.edgeType)
  const { onlyEdgeLabel, toggleHiddenEdgeLabel } = useExploreStore.getState()

  const edge = document.edges.find((candidate) => candidate.id === edgeId)
  if (!edge) return null

  const fromNode = document.nodes.find((n) => n.id === edge.from.nodeId)
  const toNode = document.nodes.find((n) => n.id === edge.to.nodeId)
  const fromLabel = fromNode ? truncate(getNodeTitle(fromNode)) : 'Source'
  const toLabel = toNode ? truncate(getNodeTitle(toNode)) : 'Target'
  const verb = edge.label?.trim() ?? ''

  const allEdgeLabels = Array.from(new Set(document.edges.map((candidate) => candidate.label ?? '')))

  return (
    <MenuGroup>
      <MenuGroupLabel className="max-w-56 truncate">
        {fromLabel} → {toLabel}
      </MenuGroupLabel>

      <MenuItem onClick={() => onEditEdgeLabel(edgeId, anchorPoint)}>
        {verb ? 'Edit Relation Label…' : 'Add Relation Label…'}
      </MenuItem>
      {verb && (
        <>
          <MenuItem onClick={() => run(ops.setEdgeLabel(edgeId, ''))}>Clear Label</MenuItem>
          <MenuItem onClick={() => void copyToClipboard(verb)}>Copy Label</MenuItem>
        </>
      )}
      <MenuItem onClick={() => run(ops.reverseEdge(edgeId))}>Reverse Direction</MenuItem>

      <MenuSeparator />

      <MenuItem
        onClick={() => {
          run(ops.selectNodes([edge.from.nodeId]))
          onRevealNode(edge.from.nodeId)
        }}
      >
        Select Source ({fromLabel})
      </MenuItem>
      <MenuItem
        onClick={() => {
          run(ops.selectNodes([edge.to.nodeId]))
          onRevealNode(edge.to.nodeId)
        }}
      >
        Select Target ({toLabel})
      </MenuItem>
      <MenuItem
        onClick={() => {
          const ids = [edge.from.nodeId, edge.to.nodeId]
          run(ops.selectNodes(ids))
          onFitNodes(ids)
        }}
      >
        Select Both Endpoints
      </MenuItem>

      <MenuSeparator />

      <MenuItem onClick={() => onlyEdgeLabel(verb, allEdgeLabels)}>
        {verb ? `Only Show "${truncate(verb, 20)}"` : 'Only Show Unlabeled'}
      </MenuItem>
      <MenuItem
        onClick={() => {
          toggleHiddenEdgeLabel(verb)
          run(ops.select(null))
        }}
      >
        {verb ? `Hide "${truncate(verb, 20)}" Relations` : 'Hide Unlabeled Relations'}
      </MenuItem>

      <RadioSubmenu
        label="Edge Shape"
        className="min-w-40"
        value={edgeType}
        options={EDGE_SHAPE_OPTIONS}
        onValueChange={(edgeType) => useSettings.setState({ edgeType })}
      />

      <MenuSeparator />

      <MenuItem variant="danger" shortcut={DEL_KEY} onClick={() => run(ops.deleteEdge(edgeId))}>
        Delete Edge
      </MenuItem>
    </MenuGroup>
  )
}
