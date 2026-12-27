import type { Point } from '../../geometry'
import {
  findGroupAtPoint,
  type GroupContainer,
  type GroupDropAssignment,
} from '../../graph/layouts'
import { isEntityNode, type MindMapDocument } from '../../graph/model'
import {
  batchSetProperties,
  planPropertyEdits,
} from '../../graph/operations/properties'
import { getEntityProperty, parsePropertyNumber } from '../../graph/queries'
import { getSelectedNodeIds, type GraphState } from '../../graph/state'
import type { ExploreActions } from '../state/explore'
import type { MindMapStore } from '../state/store'

export function visibleDragNodes(
  { document, selection }: GraphState,
  id: string,
  visible: ReadonlySet<string> | null,
) {
  const selected = getSelectedNodeIds(selection)
  const ids = new Set(selected.includes(id) ? selected : [id])
  return document.nodes.filter(
    (node) => ids.has(node.id) && (!visible || visible.has(node.id)),
  )
}

type Assignment = {
  kind: 'assign'
  target: GroupContainer
  assignment: GroupDropAssignment
  ids: string[]
}

type GroupDrop = Assignment | { kind: 'local' | 'blocked' }

/** A hit on the current cell can still move selected peers from other cells. */
export function resolveGroupDrop(
  graph: GraphState,
  groups: readonly GroupContainer[],
  point: Point,
  id: string,
  visible: ReadonlySet<string> | null,
): GroupDrop {
  const target = findGroupAtPoint(groups, point)
  if (!target) return { kind: 'local' }
  const local = target.nodeIds.includes(id)
  const assignment = target.dropTarget
  if (assignment) {
    const members = new Set(target.nodeIds)
    const candidates = visibleDragNodes(graph, id, visible)
      .filter(
        (node) =>
          !members.has(node.id) &&
          (!assignment.entityType || node.type === assignment.entityType),
      )
      .map((node) => node.id)
    const plan = planPropertyEdits(
      graph.document,
      candidates,
      assignment.changes,
    )
    if (plan.error !== null) return { kind: 'blocked' }
    if (plan.updates.size) {
      return {
        kind: 'assign',
        target,
        assignment,
        ids: [...plan.updates.keys()],
      }
    }
  }
  return { kind: local ? 'local' : 'blocked' }
}

export function groupDropPreview(document: MindMapDocument, drop: Assignment) {
  const { ids, assignment, target } = drop
  const preview = {
    nodeId: ids[0],
    targetGroupId: target.id,
    previewLabel: assignment.previewLabel,
  }
  // A single source delta would misrepresent moves from multiple Groups.
  if (ids.length !== 1) return preview
  const node = document.nodes.find((n) => n.id === ids[0])
  if (!node || !isEntityNode(node)) return preview
  const key = target.summaryKey
  const sampleRaw = key && getEntityProperty(node, key)
  const deltaValue = sampleRaw ? parsePropertyNumber(sampleRaw) : null
  return deltaValue === null ? preview : { ...preview, deltaValue, sampleRaw }
}

/**
 * A submitted operation can still be rejected. Only retire positions after
 * a successful write, using the original top-level owner of each moved card.
 */
export function commitGroupDrop(
  drop: Assignment,
  groups: readonly GroupContainer[],
  run: MindMapStore['run'],
  setOffset: ExploreActions['setFreeNodeOffset'],
) {
  if (!run(batchSetProperties(drop.ids, drop.assignment.changes))) return
  const moved = new Set(drop.ids)
  for (const group of groups) {
    if (group.itemStyle !== 'free') continue
    for (const id of group.nodeIds) {
      if (moved.has(id)) setOffset(group.id, id, null)
    }
  }
}
