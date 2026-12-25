import type { Point, Size } from '../geometry'
import type { IconName } from '../icons/names'
import type {
  MindMapNode,
  NodeColor,
  NodeDataMap,
  NodeType,
  Port,
} from './model'

export type NodeSpec<T extends NodeType> = {
  /** Width is fixed. Height is the starting point and grows with content. */
  size: Size
  ports: readonly Port[]
  /** The icon new nodes start with. */
  icon: IconName
  createData: () => NodeDataMap[T]
}

export const DEFAULT_NODE_TYPE: NodeType = 'text'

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
    icon: 'text',
    createData: () => ({ text: '' }),
  },
}

export function getNodeSpec<T extends NodeType>(type: T): NodeSpec<T> {
  return nodeTypes[type]
}

export function createNode(
  id: string,
  type: NodeType,
  { x, y }: Point,
  color: NodeColor | null = null,
): MindMapNode {
  const { icon, createData } = getNodeSpec(type)
  return {
    id,
    type,
    x,
    y,
    appearance: {
      colorMode: color ? 'left' : 'none',
      color: color ?? 'blue',
      icon,
    },
    data: createData(),
  }
}
