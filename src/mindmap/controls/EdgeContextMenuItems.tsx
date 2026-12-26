import {
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
} from '../../components/ui/menu'
import type { EdgeType } from '../../graph/model'
import * as ops from '../../graph/operations'
import { useExploreStore } from '../state/explore'
import { useSettings } from '../state/settings'
import { useGraph, useRun } from '../state/store'
import { copyToClipboard, getNodeTitle } from './copy'
import { DEL_KEY } from './types'

const EDGE_SHAPE_OPTIONS: readonly { value: EdgeType; label: string }[] = [
  { value: 'curve', label: 'Curved' },
  { value: 'organic', label: 'Organic' },
  { value: 'arc', label: 'Arc' },
  { value: 'straight', label: 'Straight' },
  { value: 'smooth-step', label: 'Smooth Step' },
  { value: 'elbow', label: 'Elbow' },
]

function truncate(text: string, max = 18): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

type Props = {
  edgeId: string
  anchorPoint: { x: number; y: number }
  onEditLabel: (edgeId: string, anchorPoint: { x: number; y: number }) => void
  onRevealNode: (nodeId: string) => void
  onFitNodes: (nodeIds: readonly string[]) => void
}

/** Edge Level 2 context menu items. */
export function EdgeContextMenuItems({
  edgeId,
  anchorPoint,
  onEditLabel,
  onRevealNode,
  onFitNodes,
}: Props) {
  const run = useRun()
  const document = useGraph((graph) => graph.document)
  const edgeType = useSettings((settings) => settings.edgeType)
  const onlyEdgeLabel = useExploreStore((state) => state.onlyEdgeLabel)
  const toggleHiddenEdgeLabel = useExploreStore(
    (state) => state.toggleHiddenEdgeLabel,
  )

  const edge = document.edges.find((candidate) => candidate.id === edgeId)
  if (!edge) return null

  const fromNode = document.nodes.find((n) => n.id === edge.from.nodeId)
  const toNode = document.nodes.find((n) => n.id === edge.to.nodeId)
  const fromLabel = fromNode ? truncate(getNodeTitle(fromNode)) : 'Source'
  const toLabel = toNode ? truncate(getNodeTitle(toNode)) : 'Target'
  const verb = edge.label?.trim() ?? ''

  const allEdgeLabels = Array.from(
    new Set(document.edges.map((candidate) => candidate.label ?? '')),
  )

  return (
    <MenuGroup>
      <MenuGroupLabel className="max-w-56 truncate">
        {fromLabel} → {toLabel}
      </MenuGroupLabel>

      <MenuItem onClick={() => onEditLabel(edgeId, anchorPoint)}>
        {verb ? 'Edit Relation Label…' : 'Add Relation Label…'}
      </MenuItem>
      {verb && (
        <>
          <MenuItem onClick={() => run(ops.setEdgeLabel(edgeId, ''))}>
            Clear Label
          </MenuItem>
          <MenuItem onClick={() => void copyToClipboard(verb)}>
            Copy Label
          </MenuItem>
        </>
      )}
      <MenuItem onClick={() => run(ops.reverseEdge(edgeId))}>
        Reverse Direction
      </MenuItem>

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
        {verb
          ? `Hide "${truncate(verb, 20)}" Relations`
          : 'Hide Unlabeled Relations'}
      </MenuItem>

      <MenuSub>
        <MenuSubTrigger>Edge Shape</MenuSubTrigger>
        <MenuContent
          side="right"
          align="start"
          sideOffset={2}
          className="min-w-40"
        >
          <MenuRadioGroup
            value={edgeType}
            onValueChange={(value) =>
              useSettings.setState({ edgeType: value as EdgeType })
            }
          >
            {EDGE_SHAPE_OPTIONS.map((option) => (
              <MenuRadioItem key={option.value} value={option.value}>
                {option.label}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuContent>
      </MenuSub>

      <MenuSeparator />

      <MenuItem
        variant="danger"
        shortcut={DEL_KEY}
        onClick={() => run(ops.deleteEdge(edgeId))}
      >
        Delete Edge
      </MenuItem>
    </MenuGroup>
  )
}
