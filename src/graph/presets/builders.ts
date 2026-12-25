import type {
  EntityNodeType,
  EntityProperty,
  EntityTypeConfig,
  MindMapEdge,
  MindMapNode,
} from '../model'
import { createNode } from '../node-types'
import { createEdge } from '../operations/edges'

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

export function relation(
  id: string,
  fromNodeId: string,
  fromPortId: string,
  toNodeId: string,
  toPortId: string,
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
