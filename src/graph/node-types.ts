import type { Point, Size } from '../geometry'
import type { IconName } from '../icons/names'
import {
  isEntityNodeType,
  type BuiltInNodeType,
  type EntityNodeType,
  type EntityTypeConfig,
  type MindMapNode,
  type NodeColor,
  type NodeDataFor,
  type NodeType,
  type Port,
} from './model'

export type NodeSpec<T extends NodeType> = {
  /** Width is fixed. Height is the starting point and grows with content. */
  size: Size
  ports: readonly Port[]
  /** The icon new nodes start with. */
  icon: IconName
  createData: () => NodeDataFor<T>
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

export const ALL_SIDE_PORTS: readonly Port[] = [
  ...LEFT_RIGHT_PORTS,
  {
    id: 'bottom',
    label: 'bottom',
    position: { x: 0.5, y: 1 },
    direction: { x: 0, y: 1 },
  },
  {
    id: 'top',
    label: 'top',
    position: { x: 0.5, y: 0 },
    direction: { x: 0, y: -1 },
  },
]

const builtInNodeTypes: { [T in BuiltInNodeType]: NodeSpec<T> } = {
  text: {
    size: { width: 200, height: 36 },
    ports: LEFT_RIGHT_PORTS,
    icon: 'text',
    createData: () => ({ text: '' }),
  },
}

const ENTITY_NODE_SPEC: NodeSpec<EntityNodeType> = {
  size: { width: 232, height: 36 },
  ports: ALL_SIDE_PORTS,
  icon: 'database',
  createData: () => ({ label: '', properties: [] }),
}

export function getEntityTypeConfig(
  entityTypes: readonly EntityTypeConfig[] | undefined,
  type: NodeType,
): EntityTypeConfig | undefined {
  if (!isEntityNodeType(type)) return undefined
  return entityTypes?.find((entry) => entry.type === type)
}

export function getNodeSpec<T extends NodeType>(
  type: T,
  entityTypes?: readonly EntityTypeConfig[],
): NodeSpec<T> {
  if (isEntityNodeType(type)) {
    const config = getEntityTypeConfig(entityTypes, type)
    return (
      config ? { ...ENTITY_NODE_SPEC, icon: config.icon } : ENTITY_NODE_SPEC
    ) as NodeSpec<T>
  }
  return builtInNodeTypes[type as BuiltInNodeType] as NodeSpec<T>
}

export function createNode<T extends NodeType>(
  id: string,
  type: T,
  { x, y }: Point,
  color: NodeColor | null = null,
  entityTypes?: readonly EntityTypeConfig[],
): MindMapNode<T> {
  if (isEntityNodeType(type)) {
    const config = getEntityTypeConfig(entityTypes, type)
    return {
      id,
      type,
      x,
      y,
      appearance: {
        colorMode: config?.colorMode ?? (color ? 'left' : 'left'),
        color: config?.color ?? color ?? 'blue',
        icon: config?.icon ?? ENTITY_NODE_SPEC.icon,
      },
      data: ENTITY_NODE_SPEC.createData(),
    } as MindMapNode<T>
  }
  const { icon, createData } = builtInNodeTypes[type as BuiltInNodeType]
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
  } as MindMapNode<T>
}
