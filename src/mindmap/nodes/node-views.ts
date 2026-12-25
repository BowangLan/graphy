import type { ComponentType } from 'react'
import {
  isEntityNodeType,
  type BuiltInNodeType,
  type EntityNodeType,
  type EntityTypeConfig,
  type NodeDataFor,
  type NodeType,
} from '../../graph/model'
import { EntityNode } from './entity/EntityNode'
import { TextNode } from './text/TextNode'

export type NodeContentProps<T extends NodeType> = {
  data: NodeDataFor<T>
  entityType?: EntityTypeConfig
  isEditing: boolean
  /** Shows extra details (such as entity properties) without entering edit mode. */
  isExpanded?: boolean
  /** Called on every change. Escape restores the data from before the edit. */
  onChange: (data: NodeDataFor<T>) => void
  onDone: () => void
}

/** How a node type looks. Its size, ports and data are in graph/node-types.ts. */
export type NodeViewSpec<T extends NodeType> = {
  /** Accessible name. */
  getLabel: (data: NodeDataFor<T>, entityType?: EntityTypeConfig) => string
  /** Shown to the right of the icon. */
  Content: ComponentType<NodeContentProps<T>>
}

const builtInNodeViews: { [T in BuiltInNodeType]: NodeViewSpec<T> } = {
  text: {
    getLabel: (data) => data.text || 'Empty node',
    Content: TextNode,
  },
}

const entityNodeView: NodeViewSpec<EntityNodeType> = {
  getLabel: (data, entityType) => {
    const kind = entityType?.label ?? 'Entity'
    return data.label ? `${kind}: ${data.label}` : `Untitled ${kind}`
  },
  Content: EntityNode,
}

export function getNodeView<T extends NodeType>(type: T): NodeViewSpec<T> {
  if (isEntityNodeType(type)) {
    return entityNodeView as NodeViewSpec<T>
  }
  return builtInNodeViews[type as BuiltInNodeType] as NodeViewSpec<T>
}
