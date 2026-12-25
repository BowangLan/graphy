import type {
  EntityNodeType,
  EntityProperty,
  EntityTypeConfig,
  MindMapEdge,
  MindMapNode,
} from '../model'
import { createNode } from '../node-types'
import { createEdge } from '../operations/edges'

const COL_STEP = 420
const ROW_STEP = 170
const NODE_HALF_WIDTH = 116

export type EntityNodeDraft = {
  id: string
  type: EntityNodeType
  label: string
  properties: EntityProperty[]
}

export function entityNode(
  id: string,
  type: EntityNodeType,
  x: number,
  y: number,
  label: string,
  properties: EntityProperty[],
  entityTypes: readonly EntityTypeConfig[],
): MindMapNode {
  return {
    ...createNode(id, type, { x, y }, null, entityTypes),
    data: { label, properties },
  }
}

export function columnNodes(
  col: number,
  totalCols: number,
  drafts: readonly EntityNodeDraft[],
  entityTypes: readonly EntityTypeConfig[],
): MindMapNode[] {
  const x = (col - (totalCols - 1) / 2) * COL_STEP - NODE_HALF_WIDTH
  const startY = -((drafts.length - 1) / 2) * ROW_STEP
  return drafts.map((draft, row) =>
    entityNode(
      draft.id,
      draft.type,
      x,
      startY + row * ROW_STEP,
      draft.label,
      draft.properties,
      entityTypes,
    ),
  )
}

/** Edges leave from the right and arrive on the left, like everywhere else. */
export function relation(
  id: string,
  fromNodeId: string,
  fromPortId: 'right',
  toNodeId: string,
  toPortId: 'left',
  label: string,
): MindMapEdge {
  return createEdge(
    id,
    'curve',
    { nodeId: fromNodeId, portId: fromPortId },
    { nodeId: toNodeId, portId: toPortId },
    label,
  )
}
