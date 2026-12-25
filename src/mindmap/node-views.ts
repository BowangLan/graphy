import type { ComponentType } from 'react'
import type { NodeDataMap, NodeType } from '../graph/model'
import { TextNode } from './TextNode'

export type NodeContentProps<T extends NodeType> = {
  data: NodeDataMap[T]
  isEditing: boolean
  /** Called on every change. Escape restores the data from before the edit. */
  onChange: (data: NodeDataMap[T]) => void
  onDone: () => void
}

/** How a node type looks. Its size, ports and data are in graph/node-types.ts. */
export type NodeViewSpec<T extends NodeType> = {
  /** Accessible name. */
  getLabel: (data: NodeDataMap[T]) => string
  /** Shown to the right of the icon. */
  Content: ComponentType<NodeContentProps<T>>
}

const nodeViews: { [T in NodeType]: NodeViewSpec<T> } = {
  text: {
    getLabel: (data) => data.text || 'Empty node',
    Content: TextNode,
  },
}

export function getNodeView<T extends NodeType>(type: T): NodeViewSpec<T> {
  return nodeViews[type]
}
