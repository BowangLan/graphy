import { createBlankDocument } from './blank'
import { createCrmNetworkDocument } from './crm-network'
import { createKnowledgeGraphDocument } from './knowledge-graph'
import { createSystemArchitectureDocument } from './system-architecture'
import type { GraphPreset } from './types'

export type { GraphPreset }

export const GRAPH_PRESETS: readonly GraphPreset[] = [
  {
    id: 'system-architecture',
    name: 'System Architecture',
    description: 'Microservices, databases, queues, gateways, and owning teams',
    createDocument: createSystemArchitectureDocument,
  },
  {
    id: 'crm-network',
    name: 'CRM & Organization',
    description: 'People, companies, deals, products, and account relationships',
    createDocument: createCrmNetworkDocument,
  },
  {
    id: 'knowledge-graph',
    name: 'Knowledge Graph',
    description: 'Concepts, research papers, authors, datasets, and institutions',
    createDocument: createKnowledgeGraphDocument,
  },
  {
    id: 'blank',
    name: 'Blank Graph',
    description: 'Start with a single entity node on a clean canvas',
    createDocument: createBlankDocument,
  },
]

export const DEFAULT_PRESET_ID = GRAPH_PRESETS[0].id
