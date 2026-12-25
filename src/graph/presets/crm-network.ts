import type {
  EntityTypeConfig,
  MindMapDocument,
  MindMapEdge,
  MindMapNode,
} from '../model'
import { entityNode, relation } from './builders'

export function createCrmNetworkDocument(): MindMapDocument {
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
