import type { ComponentType } from 'react'
import { TextNode } from './TextNode'
import type { MindMapNode, NodeDataMap, NodeType, Port } from './types'

export type NodeContentProps<T extends NodeType> = {
  data: NodeDataMap[T]
  isEditing: boolean
  /** Called on every change. Escape restores the data from before the edit. */
  onChange: (data: NodeDataMap[T]) => void
  onDone: () => void
}

export type NodeSpec<T extends NodeType> = {
  /** Width is fixed. Height is the starting point and grows with content. */
  size: { width: number; height: number }
  ports: readonly Port[]
  createData: () => NodeDataMap[T]
  /** Accessible name. */
  getLabel: (data: NodeDataMap[T]) => string
  Content: ComponentType<NodeContentProps<T>>
}

export const LEFT_RIGHT_PORTS: readonly Port[] = [
  {
    id: 'right',
    label: 'right',
    position: { x: 1, y: 0.5 },
    direction: { x: 1, y: 0 },
  },
  {
    id: 'left',
    label: 'left',
    position: { x: 0, y: 0.5 },
    direction: { x: -1, y: 0 },
  },
]

const nodeTypes: { [T in NodeType]: NodeSpec<T> } = {
  text: {
    size: { width: 200, height: 46 },
    ports: LEFT_RIGHT_PORTS,
    createData: () => ({ text: '' }),
    getLabel: (data) => data.text || 'Empty node',
    Content: TextNode,
  },
}

export function getNodeSpec<T extends NodeType>(type: T): NodeSpec<T> {
  return nodeTypes[type]
}

export function createNode(
  type: NodeType,
  position: { x: number; y: number },
): MindMapNode {
  return {
    id: crypto.randomUUID(),
    type,
    ...position,
    data: getNodeSpec(type).createData(),
  }
}
