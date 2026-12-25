import type { Point, Size } from '../geometry'
import type { IconName } from '../icons/names'
import {
  isEntityNodeType,
  type BuiltInNodeType,
  type CollapsedAttributeView,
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
  /** At least one input and one output. */
  ports: readonly Port[]
  /** The icon new nodes start with. */
  icon: IconName
  createData: () => NodeDataFor<T>
}

export const DEFAULT_NODE_TYPE: NodeType = 'text'

/** In on the left, out on the right. */
const LEFT_RIGHT_PORTS: readonly Port[] = [
  {
    id: 'right',
    role: 'output',
    label: 'Output',
    position: { x: 1, y: 0.5 },
    direction: { x: 1, y: 0 },
  },
  {
    id: 'left',
    role: 'input',
    label: 'Input',
    position: { x: 0, y: 0.5 },
    direction: { x: -1, y: 0 },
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
  ports: LEFT_RIGHT_PORTS,
  icon: 'database',
  createData: () => ({ label: '', properties: [] }),
}

export function getCollapsedAttributeView(
  entity: EntityTypeConfig,
  key: string,
): CollapsedAttributeView {
  const views = entity.collapsedAttributeViews
  if (!views || !Object.hasOwn(views, key)) return 'row'
  return views[key] ?? 'row'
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

/** The ports an edge from `port` can go to. */
export const getMatchingPorts = (ports: readonly Port[], { role }: Port) =>
  ports.filter((port) => port.role !== role)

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
