import type { EntityTypeConfig, MindMapDocument } from '../model'
import { entityNode } from './builders'

export function createBlankDocument(): MindMapDocument {
  const entityTypes: EntityTypeConfig[] = [
    {
      type: 'entity:node',
      label: 'Entity',
      attributes: [],
      icon: 'database',
      color: 'blue',
      colorMode: 'left',
    },
  ]
  return {
    entityTypes,
    nodes: [
      entityNode('root', 'entity:node', -116, -32, 'Central Entity', [], entityTypes),
    ],
    edges: [],
  }
}
