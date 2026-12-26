import type { Point } from '../geometry'
import type { IconName } from '../icons/names'

/** A key-value property stored on an entity node. */
export type EntityProperty = {
  key: string
  value: string
  /** Only present in the read projection. Preserve individual names, including commas. */
  derivedValues?: readonly string[]
}

export type AttributeBase = { key: string; required?: boolean }

export type ManualAttribute = AttributeBase &
  (
    | { kind: 'text' | 'number' | 'date' | 'boolean' }
    | { kind: 'singleChoice' | 'multipleChoice'; options: readonly string[] }
  )

export type EntityAttribute = ManualAttribute | DerivedAttribute

export type DerivedAttribute = AttributeBase & {
  kind: 'relationship'
  target: EntityNodeType
  direction: 'outgoing' | 'incoming'
  relationship?: string
  cardinality: 'single' | 'multiple'
}

/** Data stored by any dynamic entity node. */
export type EntityNodeData = {
  label: string
  properties: EntityProperty[]
  notes?: string
}

/**
 * Built-in node types and the data each stores. To add a built-in node type,
 * add an entry here, a matching spec in node-types.ts, and a view in
 * mindmap/nodes/node-views.ts.
 */
export type BuiltInNodeDataMap = {
  text: { text: string }
}

/** Alias kept for backwards compatibility. */
export type NodeDataMap = BuiltInNodeDataMap

export type BuiltInNodeType = keyof BuiltInNodeDataMap

/** Dynamic entity node types use the `entity:` prefix so they never collide with built-ins. */
export type EntityNodeType = `entity:${string}`

export type NodeType = BuiltInNodeType | EntityNodeType

export type NodeDataFor<T extends NodeType> = T extends BuiltInNodeType
  ? BuiltInNodeDataMap[T]
  : EntityNodeData

export type NodeData = BuiltInNodeDataMap[BuiltInNodeType] | EntityNodeData

export function isEntityNodeType(type: NodeType): type is EntityNodeType {
  return type.startsWith('entity:')
}

export function isEntityNode(node: MindMapNode): node is EntityNode {
  return isEntityNodeType(node.type)
}

export function createEntityNodeType(slug: string): EntityNodeType {
  const normalized = slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `entity:${normalized || 'entity'}`
}

/** Each has a matching --color-node-* token in index.css. */
export const NODE_COLORS = [
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
] as const

export type NodeColor = (typeof NODE_COLORS)[number]

/** Where a node shows its color. The icon takes it too, except in 'none'. */
export type ColorMode = 'none' | 'left' | 'all'

/** How a node looks, whatever its type. */
export type NodeAppearance = {
  colorMode: ColorMode
  /** Kept while the mode is 'none', so switching back restores it. */
  color: NodeColor
  icon: IconName
}

export type CollapsedAttributeView = 'row' | 'badge' | 'stat' | 'text'

/** Schema definition for a dynamic entity type in a graph document. */
export type EntityTypeConfig = {
  attributes?: readonly EntityAttribute[]
  /** Legacy documents stored only relationship fields. */
  derivedAttributes?: readonly Omit<DerivedAttribute, 'kind'>[]
  defaultGroupBy?: string | null
  /** Property keys shown below the name on collapsed cards, in display order. */
  collapsedAttributes?: readonly string[]
  /** Styles are keyed by property so hiding or moving an attribute preserves its view. */
  collapsedAttributeViews?: Readonly<
    Partial<Record<string, CollapsedAttributeView>>
  >
  type: EntityNodeType
  label: string
  icon: IconName
  color: NodeColor
  colorMode: ColorMode
}

export type BuiltInNode<T extends BuiltInNodeType = BuiltInNodeType> = {
  [K in T]: {
    id: string
    type: K
    /** World coordinates of the top-left corner. */
    x: number
    y: number
    appearance: NodeAppearance
    data: BuiltInNodeDataMap[K]
  }
}[T]

export type EntityNode<T extends EntityNodeType = EntityNodeType> = {
  id: string
  type: T
  /** World coordinates of the top-left corner. */
  x: number
  y: number
  appearance: NodeAppearance
  data: EntityNodeData
}

/** A union discriminated by `type`, so checking it narrows `data`. */
export type MindMapNode<T extends NodeType = NodeType> =
  | (T extends BuiltInNodeType ? BuiltInNode<T> : never)
  | (T extends EntityNodeType ? EntityNode<T> : never)

export type PortRole = 'input' | 'output'

/** A place on a node where edges attach. */
export type Port = {
  id: string
  /** Edges run from an output to an input. */
  role: PortRole
  label: string
  /** Position as a fraction of the node's size: { x: 1, y: 0.5 } is mid-right. */
  position: Point
  /** Unit vector pointing away from the node. Edges leave this way. */
  direction: Point
}

export type EdgeEnd = { nodeId: string; portId: string }

/** To add an edge type, extend this and add a spec in mindmap/edges/edge-types.ts. */
export const EDGE_TYPES = [
  'curve',
  'organic',
  'arc',
  'straight',
  'smooth-step',
  'elbow',
] as const

export type EdgeType = (typeof EDGE_TYPES)[number]

/** Runs from parent/source to child/target. */
export type MindMapEdge = {
  id: string
  type: EdgeType
  from: EdgeEnd
  to: EdgeEnd
  /** Optional relationship label (e.g. WORKS_AT, DEPENDS_ON). */
  label?: string
}

/** Plain JSON, so it can be saved as is. */
export type MindMapDocument = {
  /** Dynamic entity types configured for this graph. */
  entityTypes?: EntityTypeConfig[]
  nodes: MindMapNode[]
  edges: MindMapEdge[]
}

/**
 * One edge, or any number of nodes in the order they were selected. `boxed`
 * means a selection box picked the nodes, which never triggers the focus layout.
 * `focused` asks for the focus layout around a single node, whatever the settings.
 */
export type Selection =
  | { kind: 'nodes'; ids: readonly string[]; boxed?: true; focused?: true }
  | { kind: 'edge'; id: string }
  | null
