import type { Point } from '../geometry'
import type { IconName } from '../icons/names'

/**
 * The data each node type stores. To add a node type, add an entry here and
 * a matching spec in node-types.ts. Its component goes in mindmap/node-views.ts.
 */
export type NodeDataMap = {
  text: { text: string }
}

export type NodeType = keyof NodeDataMap
export type NodeData = NodeDataMap[NodeType]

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

/** A union discriminated by `type`, so checking it narrows `data`. */
export type MindMapNode<T extends NodeType = NodeType> = {
  [K in T]: {
    id: string
    type: K
    /** World coordinates of the top-left corner. */
    x: number
    y: number
    appearance: NodeAppearance
    data: NodeDataMap[K]
  }
}[T]

/** A place on a node where edges attach. */
export type Port = {
  id: string
  label: string
  /** Position as a fraction of the node's size: { x: 1, y: 0.5 } is mid-right. */
  position: Point
  /** Unit vector pointing away from the node. Edges leave this way. */
  direction: Point
}

export type EdgeEnd = { nodeId: string; portId: string }

/** To add an edge type, extend this and add a spec in mindmap/edge-types.ts. */
export const EDGE_TYPES = ['curve', 'straight', 'elbow'] as const

export type EdgeType = (typeof EDGE_TYPES)[number]

/** Runs from parent to child. */
export type MindMapEdge = {
  id: string
  type: EdgeType
  from: EdgeEnd
  to: EdgeEnd
}

/** Plain JSON, so it can be saved as is. */
export type MindMapDocument = {
  nodes: MindMapNode[]
  edges: MindMapEdge[]
}

/** One edge, or any number of nodes in the order they were selected. */
export type Selection =
  | { kind: 'nodes'; ids: readonly string[] }
  | { kind: 'edge'; id: string }
  | null
