import type { ComponentType, ReactNode } from 'react'
import {
  isEntityNodeType,
  type BuiltInNodeType,
  type EntityNodeType,
  type EntityTypeConfig,
  type NodeDataFor,
  type NodeType,
} from '../../graph/model'
import { EntityNode } from './entity/EntityNode'
import type {
  CompareDiffKey,
  RowAnchorsChangeHandler,
  SheetRowColumn,
} from './entity/types'
import { TextNode } from './text/TextNode'

export type { CompareDiffKey, RowAnchorsChangeHandler, SheetRowColumn }

export type NodeContentProps<T extends NodeType> = {
  id: string
  type: T
  data: NodeDataFor<T>
  entityType?: EntityTypeConfig
  isEditing: boolean
  /** Shows extra details (such as entity properties) without entering edit mode. */
  isExpanded?: boolean
  /** Renders the in-place 340px Part-the-Waters Focus Card. */
  isUnfolded?: boolean
  /** Renders a hairline-divided spreadsheet row in Sheet mode. */
  isSheetRow?: boolean
  /** Renders aligned comparison diff rows in Compare mode. */
  isCompareCard?: boolean
  /** Renders a compact column header tile in Relation Matrix Pivot mode. */
  isPivotHeaderTile?: boolean
  /** Optional appearance popover control rendered inside full-bleed cards. */
  iconControl?: ReactNode
  sheetColumns?: readonly SheetRowColumn[]
  compareKeys?: readonly CompareDiffKey[]
  onNeighborClick?: (neighborId: string) => void
  onJumpToNode?: (nodeId: string) => void
  onRowAnchorsChange?: RowAnchorsChangeHandler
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
