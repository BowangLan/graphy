import type {
  EntityNodeType,
  EntityProperty,
  EntityTypeConfig,
  MindMapDocument,
  MindMapEdge,
  MindMapNode,
} from './model'
import { createNode } from './node-types'
import { createEdge } from './operations/edges'

export type GraphPreset = {
  id: string
  name: string
  description: string
  createDocument: () => MindMapDocument
}

function entityNode(
  id: string,
  type: EntityNodeType,
  x: number,
  y: number,
  label: string,
  properties: EntityProperty[],
  entityTypes: readonly EntityTypeConfig[],
): MindMapNode {
  return {
    ...createNode(id, type, { x, y }, null, entityTypes),
    data: { label, properties },
  }
}

function relation(
  id: string,
  fromNodeId: string,
  fromPortId: string,
  toNodeId: string,
  toPortId: string,
  label: string,
): MindMapEdge {
  return createEdge(
    id,
    'curve',
    { nodeId: fromNodeId, portId: fromPortId },
    { nodeId: toNodeId, portId: toPortId },
    label,
  )
}

function createSystemArchitectureDocument(): MindMapDocument {
  const entityTypes: EntityTypeConfig[] = [
    {
      type: 'entity:gateway',
      label: 'Gateway',
      icon: 'globe',
      color: 'purple',
      colorMode: 'left',
    },
    {
      type: 'entity:service',
      label: 'Service',
      icon: 'code',
      color: 'blue',
      colorMode: 'left',
    },
    {
      type: 'entity:database',
      label: 'Database',
      icon: 'database',
      color: 'green',
      colorMode: 'left',
    },
    {
      type: 'entity:queue',
      label: 'Queue',
      icon: 'bolt',
      color: 'orange',
      colorMode: 'left',
    },
    {
      type: 'entity:team',
      label: 'Team',
      icon: 'people',
      color: 'teal',
      colorMode: 'left',
    },
  ]

  const nodes: MindMapNode[] = [
    entityNode(
      'gw-edge',
      'entity:gateway',
      -520,
      -40,
      'API Gateway',
      [
        { key: 'protocol', value: 'HTTPS / gRPC' },
        { key: 'sla', value: '99.99%' },
      ],
      entityTypes,
    ),
    entityNode(
      'svc-auth',
      'entity:service',
      -120,
      -200,
      'Auth Service',
      [
        { key: 'runtime', value: 'Go 1.24' },
        { key: 'tier', value: 'Tier 0' },
      ],
      entityTypes,
    ),
    entityNode(
      'svc-orders',
      'entity:service',
      -120,
      -20,
      'Orders Service',
      [
        { key: 'runtime', value: 'TypeScript' },
        { key: 'replicas', value: '12' },
      ],
      entityTypes,
    ),
    entityNode(
      'svc-billing',
      'entity:service',
      -120,
      160,
      'Billing Service',
      [
        { key: 'runtime', value: 'Rust' },
        { key: 'pci', value: 'Scoped' },
      ],
      entityTypes,
    ),
    entityNode(
      'db-users',
      'entity:database',
      290,
      -200,
      'Users DB',
      [
        { key: 'engine', value: 'Postgres 16' },
        { key: 'region', value: 'us-east-1' },
      ],
      entityTypes,
    ),
    entityNode(
      'db-orders',
      'entity:database',
      290,
      -40,
      'Orders DB',
      [
        { key: 'engine', value: 'Postgres 16' },
        { key: 'shards', value: '4' },
      ],
      entityTypes,
    ),
    entityNode(
      'q-events',
      'entity:queue',
      290,
      110,
      'Order Events',
      [
        { key: 'broker', value: 'Kafka' },
        { key: 'retention', value: '7d' },
      ],
      entityTypes,
    ),
    entityNode(
      'db-ledger',
      'entity:database',
      290,
      250,
      'Ledger DB',
      [
        { key: 'engine', value: 'CockroachDB' },
        { key: 'mode', value: 'Multi-region' },
      ],
      entityTypes,
    ),
    entityNode(
      'team-platform',
      'entity:team',
      -520,
      -220,
      'Platform Team',
      [{ key: 'lead', value: 'Maya Chen' }],
      entityTypes,
    ),
    entityNode(
      'team-commerce',
      'entity:team',
      -520,
      160,
      'Commerce Team',
      [{ key: 'lead', value: 'Devon Brooks' }],
      entityTypes,
    ),
  ]

  const edges: MindMapEdge[] = [
    relation('e-gw-auth', 'gw-edge', 'right', 'svc-auth', 'left', 'ROUTES_TO'),
    relation(
      'e-gw-orders',
      'gw-edge',
      'right',
      'svc-orders',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-gw-billing',
      'gw-edge',
      'right',
      'svc-billing',
      'left',
      'ROUTES_TO',
    ),
    relation('e-auth-db', 'svc-auth', 'right', 'db-users', 'left', 'READS'),
    relation(
      'e-orders-db',
      'svc-orders',
      'right',
      'db-orders',
      'left',
      'WRITES',
    ),
    relation(
      'e-orders-q',
      'svc-orders',
      'right',
      'q-events',
      'left',
      'PUBLISHES',
    ),
    relation(
      'e-billing-q',
      'svc-billing',
      'right',
      'q-events',
      'left',
      'CONSUMES',
    ),
    relation(
      'e-billing-db',
      'svc-billing',
      'right',
      'db-ledger',
      'left',
      'WRITES',
    ),
    relation(
      'e-plat-gw',
      'team-platform',
      'bottom',
      'gw-edge',
      'top',
      'OWNS',
    ),
    relation(
      'e-plat-auth',
      'team-platform',
      'right',
      'svc-auth',
      'left',
      'OWNS',
    ),
    relation(
      'e-comm-orders',
      'team-commerce',
      'right',
      'svc-orders',
      'left',
      'OWNS',
    ),
    relation(
      'e-comm-billing',
      'team-commerce',
      'right',
      'svc-billing',
      'left',
      'OWNS',
    ),
  ]

  return { entityTypes, nodes, edges }
}

function createCrmNetworkDocument(): MindMapDocument {
  const entityTypes: EntityTypeConfig[] = [
    {
      type: 'entity:person',
      label: 'Person',
      icon: 'person',
      color: 'blue',
      colorMode: 'left',
    },
    {
      type: 'entity:company',
      label: 'Company',
      icon: 'work',
      color: 'purple',
      colorMode: 'left',
    },
    {
      type: 'entity:deal',
      label: 'Deal',
      icon: 'money',
      color: 'green',
      colorMode: 'left',
    },
    {
      type: 'entity:product',
      label: 'Product',
      icon: 'rocket',
      color: 'orange',
      colorMode: 'left',
    },
    {
      type: 'entity:location',
      label: 'Location',
      icon: 'place',
      color: 'teal',
      colorMode: 'left',
    },
  ]

  const nodes: MindMapNode[] = [
    entityNode(
      'co-acme',
      'entity:company',
      -120,
      -150,
      'Acme Corp',
      [
        { key: 'segment', value: 'Enterprise' },
        { key: 'employees', value: '2,400' },
      ],
      entityTypes,
    ),
    entityNode(
      'loc-sf',
      'entity:location',
      -120,
      -310,
      'San Francisco',
      [{ key: 'region', value: 'NA West' }],
      entityTypes,
    ),
    entityNode(
      'p-elena',
      'entity:person',
      -510,
      -180,
      'Elena Vance',
      [
        { key: 'role', value: 'VP Engineering' },
        { key: 'influence', value: 'Decision Maker' },
      ],
      entityTypes,
    ),
    entityNode(
      'p-marcus',
      'entity:person',
      -510,
      -10,
      'Marcus Reid',
      [
        { key: 'role', value: 'Staff Architect' },
        { key: 'influence', value: 'Champion' },
      ],
      entityTypes,
    ),
    entityNode(
      'deal-renewal',
      'entity:deal',
      260,
      -150,
      'Enterprise Renewal',
      [
        { key: 'arr', value: '$240,000' },
        { key: 'stage', value: 'Negotiation' },
      ],
      entityTypes,
    ),
    entityNode(
      'prod-cloud',
      'entity:product',
      260,
      40,
      'Graphy Cloud',
      [
        { key: 'plan', value: 'Dedicated' },
        { key: 'seats', value: '150' },
      ],
      entityTypes,
    ),
    entityNode(
      'co-northstar',
      'entity:company',
      -120,
      140,
      'Northstar Labs',
      [
        { key: 'segment', value: 'Mid-Market' },
        { key: 'employees', value: '320' },
      ],
      entityTypes,
    ),
    entityNode(
      'p-priya',
      'entity:person',
      -510,
      160,
      'Priya Nair',
      [
        { key: 'role', value: 'Head of Data' },
        { key: 'influence', value: 'Champion' },
      ],
      entityTypes,
    ),
    entityNode(
      'deal-pilot',
      'entity:deal',
      260,
      200,
      'Pilot Expansion',
      [
        { key: 'arr', value: '$65,000' },
        { key: 'stage', value: 'Proposal' },
      ],
      entityTypes,
    ),
  ]

  const edges: MindMapEdge[] = [
    relation('e-acme-sf', 'co-acme', 'top', 'loc-sf', 'bottom', 'HQ_IN'),
    relation('e-elena-acme', 'p-elena', 'right', 'co-acme', 'left', 'WORKS_AT'),
    relation(
      'e-marcus-acme',
      'p-marcus',
      'right',
      'co-acme',
      'left',
      'WORKS_AT',
    ),
    relation(
      'e-marcus-elena',
      'p-marcus',
      'top',
      'p-elena',
      'bottom',
      'REPORTS_TO',
    ),
    relation(
      'e-acme-deal',
      'co-acme',
      'right',
      'deal-renewal',
      'left',
      'HAS_DEAL',
    ),
    relation(
      'e-deal-prod',
      'deal-renewal',
      'bottom',
      'prod-cloud',
      'top',
      'INCLUDES',
    ),
    relation(
      'e-priya-ns',
      'p-priya',
      'right',
      'co-northstar',
      'left',
      'WORKS_AT',
    ),
    relation(
      'e-ns-prod',
      'co-northstar',
      'right',
      'prod-cloud',
      'left',
      'EVALUATES',
    ),
    relation(
      'e-ns-pilot',
      'co-northstar',
      'right',
      'deal-pilot',
      'left',
      'HAS_DEAL',
    ),
    relation(
      'e-pilot-prod',
      'deal-pilot',
      'top',
      'prod-cloud',
      'bottom',
      'INCLUDES',
    ),
  ]

  return { entityTypes, nodes, edges }
}

function createKnowledgeGraphDocument(): MindMapDocument {
  const entityTypes: EntityTypeConfig[] = [
    {
      type: 'entity:concept',
      label: 'Concept',
      icon: 'idea',
      color: 'yellow',
      colorMode: 'left',
    },
    {
      type: 'entity:paper',
      label: 'Paper',
      icon: 'file',
      color: 'blue',
      colorMode: 'left',
    },
    {
      type: 'entity:author',
      label: 'Author',
      icon: 'person',
      color: 'teal',
      colorMode: 'left',
    },
    {
      type: 'entity:dataset',
      label: 'Dataset',
      icon: 'database',
      color: 'purple',
      colorMode: 'left',
    },
    {
      type: 'entity:institution',
      label: 'Institution',
      icon: 'globe',
      color: 'pink',
      colorMode: 'left',
    },
  ]

  const nodes: MindMapNode[] = [
    entityNode(
      'c-gnn',
      'entity:concept',
      -120,
      -40,
      'Graph Neural Networks',
      [
        { key: 'field', value: 'Geometric DL' },
        { key: 'paradigm', value: 'Message Passing' },
      ],
      entityTypes,
    ),
    entityNode(
      'p-mpnn',
      'entity:paper',
      -520,
      -140,
      'Neural Message Passing',
      [
        { key: 'year', value: '2017' },
        { key: 'venue', value: 'ICML' },
      ],
      entityTypes,
    ),
    entityNode(
      'p-gat',
      'entity:paper',
      -520,
      80,
      'Graph Attention Networks',
      [
        { key: 'year', value: '2018' },
        { key: 'venue', value: 'ICLR' },
      ],
      entityTypes,
    ),
    entityNode(
      'a-holm',
      'entity:author',
      -520,
      -310,
      'Dr. Linnea Holm',
      [{ key: 'focus', value: 'Graph Learning' }],
      entityTypes,
    ),
    entityNode(
      'inst-eth',
      'entity:institution',
      -120,
      -310,
      'ETH Zurich',
      [{ key: 'country', value: 'Switzerland' }],
      entityTypes,
    ),
    entityNode(
      'ds-ogb',
      'entity:dataset',
      290,
      -170,
      'OGB Benchmark',
      [
        { key: 'graphs', value: '41k+' },
        { key: 'task', value: 'Node & Link' },
      ],
      entityTypes,
    ),
    entityNode(
      'c-molecules',
      'entity:concept',
      290,
      -10,
      'Molecular Property Pred.',
      [{ key: 'domain', value: 'Drug Discovery' }],
      entityTypes,
    ),
    entityNode(
      'c-fraud',
      'entity:concept',
      290,
      140,
      'Fraud Ring Detection',
      [{ key: 'domain', value: 'FinTech' }],
      entityTypes,
    ),
  ]

  const edges: MindMapEdge[] = [
    relation('e-holm-mpnn', 'a-holm', 'bottom', 'p-mpnn', 'top', 'AUTHORED'),
    relation(
      'e-holm-eth',
      'a-holm',
      'right',
      'inst-eth',
      'left',
      'AFFILIATED_WITH',
    ),
    relation('e-mpnn-gnn', 'p-mpnn', 'right', 'c-gnn', 'left', 'FORMALIZES'),
    relation('e-gat-gnn', 'p-gat', 'right', 'c-gnn', 'left', 'EXTENDS'),
    relation('e-gat-mpnn', 'p-gat', 'top', 'p-mpnn', 'bottom', 'CITES'),
    relation('e-gnn-ogb', 'c-gnn', 'right', 'ds-ogb', 'left', 'EVALUATED_ON'),
    relation('e-gnn-mol', 'c-gnn', 'right', 'c-molecules', 'left', 'USED_IN'),
    relation('e-gnn-fraud', 'c-gnn', 'right', 'c-fraud', 'left', 'USED_IN'),
  ]

  return { entityTypes, nodes, edges }
}

function createBlankDocument(): MindMapDocument {
  const entityTypes: EntityTypeConfig[] = [
    {
      type: 'entity:node',
      label: 'Entity',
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
