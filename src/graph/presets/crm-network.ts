import type {
  EntityTypeConfig,
  MindMapDocument,
  MindMapEdge,
  MindMapNode,
} from '../model'
import { columnNodes, relation } from './builders'

export function createCrmNetworkDocument(): MindMapDocument {
  const entityTypes: EntityTypeConfig[] = [
    {
      type: 'entity:location',
      label: 'Location',
      icon: 'place',
      color: 'teal',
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
      type: 'entity:person',
      label: 'Person',
      icon: 'person',
      color: 'blue',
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
  ]

  const totalCols = 5

  const nodes: MindMapNode[] = [
    ...columnNodes(
      0,
      totalCols,
      [
        {
          id: 'loc-sf',
          type: 'entity:location',
          label: 'San Francisco',
          properties: [
            { key: 'region', value: 'NA West' },
            { key: 'country', value: 'USA' },
          ],
        },
        {
          id: 'loc-nyc',
          type: 'entity:location',
          label: 'New York',
          properties: [
            { key: 'region', value: 'NA East' },
            { key: 'country', value: 'USA' },
          ],
        },
        {
          id: 'loc-london',
          type: 'entity:location',
          label: 'London',
          properties: [
            { key: 'region', value: 'EMEA' },
            { key: 'country', value: 'UK' },
          ],
        },
        {
          id: 'loc-berlin',
          type: 'entity:location',
          label: 'Berlin',
          properties: [
            { key: 'region', value: 'EMEA' },
            { key: 'country', value: 'Germany' },
          ],
        },
        {
          id: 'loc-tokyo',
          type: 'entity:location',
          label: 'Tokyo',
          properties: [
            { key: 'region', value: 'APAC' },
            { key: 'country', value: 'Japan' },
          ],
        },
        {
          id: 'loc-toronto',
          type: 'entity:location',
          label: 'Toronto',
          properties: [
            { key: 'region', value: 'NA North' },
            { key: 'country', value: 'Canada' },
          ],
        },
        {
          id: 'loc-austin',
          type: 'entity:location',
          label: 'Austin',
          properties: [
            { key: 'region', value: 'NA Central' },
            { key: 'country', value: 'USA' },
          ],
        },
        {
          id: 'loc-singapore',
          type: 'entity:location',
          label: 'Singapore',
          properties: [
            { key: 'region', value: 'APAC' },
            { key: 'country', value: 'Singapore' },
          ],
        },
        {
          id: 'loc-sydney',
          type: 'entity:location',
          label: 'Sydney',
          properties: [
            { key: 'region', value: 'ANZ' },
            { key: 'country', value: 'Australia' },
          ],
        },
        {
          id: 'loc-amsterdam',
          type: 'entity:location',
          label: 'Amsterdam',
          properties: [
            { key: 'region', value: 'EMEA' },
            { key: 'country', value: 'Netherlands' },
          ],
        },
      ],
      entityTypes,
    ),
    ...columnNodes(
      1,
      totalCols,
      [
        {
          id: 'co-acme',
          type: 'entity:company',
          label: 'Acme Corp',
          properties: [
            { key: 'segment', value: 'Enterprise' },
            { key: 'employees', value: '2,400' },
          ],
        },
        {
          id: 'co-northstar',
          type: 'entity:company',
          label: 'Northstar Labs',
          properties: [
            { key: 'segment', value: 'Mid-Market' },
            { key: 'employees', value: '320' },
          ],
        },
        {
          id: 'co-meridian',
          type: 'entity:company',
          label: 'Meridian Health',
          properties: [
            { key: 'segment', value: 'Enterprise' },
            { key: 'employees', value: '4,800' },
          ],
        },
        {
          id: 'co-helix',
          type: 'entity:company',
          label: 'Helix Robotics',
          properties: [
            { key: 'segment', value: 'Growth' },
            { key: 'employees', value: '540' },
          ],
        },
        {
          id: 'co-stratos',
          type: 'entity:company',
          label: 'Stratos Cloud',
          properties: [
            { key: 'segment', value: 'Enterprise' },
            { key: 'employees', value: '1,900' },
          ],
        },
        {
          id: 'co-cobalt',
          type: 'entity:company',
          label: 'Cobalt Financial',
          properties: [
            { key: 'segment', value: 'Enterprise' },
            { key: 'employees', value: '3,100' },
          ],
        },
        {
          id: 'co-verdant',
          type: 'entity:company',
          label: 'Verdant Energy',
          properties: [
            { key: 'segment', value: 'Mid-Market' },
            { key: 'employees', value: '780' },
          ],
        },
        {
          id: 'co-lattice',
          type: 'entity:company',
          label: 'Lattice Bio',
          properties: [
            { key: 'segment', value: 'Growth' },
            { key: 'employees', value: '410' },
          ],
        },
        {
          id: 'co-kestrel',
          type: 'entity:company',
          label: 'Kestrel Logistics',
          properties: [
            { key: 'segment', value: 'Enterprise' },
            { key: 'employees', value: '6,200' },
          ],
        },
        {
          id: 'co-solis',
          type: 'entity:company',
          label: 'Solis Retail',
          properties: [
            { key: 'segment', value: 'Mid-Market' },
            { key: 'employees', value: '1,150' },
          ],
        },
      ],
      entityTypes,
    ),
    ...columnNodes(
      2,
      totalCols,
      [
        {
          id: 'p-elena',
          type: 'entity:person',
          label: 'Elena Vance',
          properties: [
            { key: 'role', value: 'VP Engineering' },
            { key: 'influence', value: 'Decision Maker' },
          ],
        },
        {
          id: 'p-priya',
          type: 'entity:person',
          label: 'Priya Nair',
          properties: [
            { key: 'role', value: 'Head of Data' },
            { key: 'influence', value: 'Champion' },
          ],
        },
        {
          id: 'p-marcus',
          type: 'entity:person',
          label: 'Marcus Reid',
          properties: [
            { key: 'role', value: 'Chief Architect' },
            { key: 'influence', value: 'Decision Maker' },
          ],
        },
        {
          id: 'p-hannah',
          type: 'entity:person',
          label: 'Hannah Weber',
          properties: [
            { key: 'role', value: 'Director of Ops' },
            { key: 'influence', value: 'Champion' },
          ],
        },
        {
          id: 'p-kenji',
          type: 'entity:person',
          label: 'Kenji Morita',
          properties: [
            { key: 'role', value: 'CTO' },
            { key: 'influence', value: 'Executive Sponsor' },
          ],
        },
        {
          id: 'p-claire',
          type: 'entity:person',
          label: 'Claire Tremblay',
          properties: [
            { key: 'role', value: 'VP Risk' },
            { key: 'influence', value: 'Decision Maker' },
          ],
        },
        {
          id: 'p-tomas',
          type: 'entity:person',
          label: 'Tomas Herrera',
          properties: [
            { key: 'role', value: 'Grid Systems Lead' },
            { key: 'influence', value: 'Evaluator' },
          ],
        },
        {
          id: 'p-nadia',
          type: 'entity:person',
          label: 'Nadia Tan',
          properties: [
            { key: 'role', value: 'VP Bioinformatics' },
            { key: 'influence', value: 'Champion' },
          ],
        },
        {
          id: 'p-liam',
          type: 'entity:person',
          label: 'Liam Gallagher',
          properties: [
            { key: 'role', value: 'SVP Supply Chain' },
            { key: 'influence', value: 'Executive Sponsor' },
          ],
        },
        {
          id: 'p-sofia',
          type: 'entity:person',
          label: 'Sofia de Vries',
          properties: [
            { key: 'role', value: 'Head of Digital' },
            { key: 'influence', value: 'Decision Maker' },
          ],
        },
      ],
      entityTypes,
    ),
    ...columnNodes(
      3,
      totalCols,
      [
        {
          id: 'deal-renewal',
          type: 'entity:deal',
          label: 'Enterprise Renewal',
          properties: [
            { key: 'arr', value: '$240,000' },
            { key: 'stage', value: 'Negotiation' },
          ],
        },
        {
          id: 'deal-pilot',
          type: 'entity:deal',
          label: 'Pilot Expansion',
          properties: [
            { key: 'arr', value: '$65,000' },
            { key: 'stage', value: 'Proposal' },
          ],
        },
        {
          id: 'deal-clinical',
          type: 'entity:deal',
          label: 'Clinical Graph Rollout',
          properties: [
            { key: 'arr', value: '$310,000' },
            { key: 'stage', value: 'Commit' },
          ],
        },
        {
          id: 'deal-fleet',
          type: 'entity:deal',
          label: 'Fleet Telemetry Deal',
          properties: [
            { key: 'arr', value: '$115,000' },
            { key: 'stage', value: 'Discovery' },
          ],
        },
        {
          id: 'deal-global',
          type: 'entity:deal',
          label: 'Global Seat License',
          properties: [
            { key: 'arr', value: '$420,000' },
            { key: 'stage', value: 'Closed Won' },
          ],
        },
        {
          id: 'deal-compliance',
          type: 'entity:deal',
          label: 'Compliance Suite',
          properties: [
            { key: 'arr', value: '$285,000' },
            { key: 'stage', value: 'Negotiation' },
          ],
        },
        {
          id: 'deal-grid',
          type: 'entity:deal',
          label: 'Smart Grid Analytics',
          properties: [
            { key: 'arr', value: '$140,000' },
            { key: 'stage', value: 'Proposal' },
          ],
        },
        {
          id: 'deal-genomics',
          type: 'entity:deal',
          label: 'Genomics Pipeline',
          properties: [
            { key: 'arr', value: '$195,000' },
            { key: 'stage', value: 'Commit' },
          ],
        },
        {
          id: 'deal-supply',
          type: 'entity:deal',
          label: 'Supply Network Twin',
          properties: [
            { key: 'arr', value: '$510,000' },
            { key: 'stage', value: 'Negotiation' },
          ],
        },
        {
          id: 'deal-omnichannel',
          type: 'entity:deal',
          label: 'Omnichannel Graph',
          properties: [
            { key: 'arr', value: '$130,000' },
            { key: 'stage', value: 'Proposal' },
          ],
        },
      ],
      entityTypes,
    ),
    ...columnNodes(
      4,
      totalCols,
      [
        {
          id: 'prod-cloud',
          type: 'entity:product',
          label: 'Graphy Cloud',
          properties: [
            { key: 'plan', value: 'Dedicated' },
            { key: 'seats', value: '150' },
          ],
        },
        {
          id: 'prod-enterprise',
          type: 'entity:product',
          label: 'Graphy Enterprise',
          properties: [
            { key: 'plan', value: 'Self-Hosted' },
            { key: 'sla', value: '99.99%' },
          ],
        },
        {
          id: 'prod-analytics',
          type: 'entity:product',
          label: 'Graph Analytics SDK',
          properties: [
            { key: 'tier', value: 'Add-on' },
            { key: 'runtime', value: 'Spark / Python' },
          ],
        },
        {
          id: 'prod-edge',
          type: 'entity:product',
          label: 'Edge Sync Engine',
          properties: [
            { key: 'tier', value: 'Add-on' },
            { key: 'latency', value: '< 15ms' },
          ],
        },
        {
          id: 'prod-governance',
          type: 'entity:product',
          label: 'Data Governance Pack',
          properties: [
            { key: 'tier', value: 'Enterprise' },
            { key: 'sso', value: 'SAML / SCIM' },
          ],
        },
        {
          id: 'prod-audit',
          type: 'entity:product',
          label: 'Compliance & Audit',
          properties: [
            { key: 'tier', value: 'Enterprise' },
            { key: 'certs', value: 'SOC2 / HIPAA' },
          ],
        },
        {
          id: 'prod-telemetry',
          type: 'entity:product',
          label: 'Stream Ingestor',
          properties: [
            { key: 'tier', value: 'Add-on' },
            { key: 'connector', value: 'Kafka / CDC' },
          ],
        },
        {
          id: 'prod-studio',
          type: 'entity:product',
          label: 'Graphy Studio',
          properties: [
            { key: 'plan', value: 'Team' },
            { key: 'collab', value: 'Real-time' },
          ],
        },
        {
          id: 'prod-sync',
          type: 'entity:product',
          label: 'Warehouse Connector',
          properties: [
            { key: 'tier', value: 'Add-on' },
            { key: 'targets', value: 'Snowflake / BQ' },
          ],
        },
        {
          id: 'prod-commerce',
          type: 'entity:product',
          label: 'Customer 360 Pack',
          properties: [
            { key: 'tier', value: 'Solution' },
            { key: 'templates', value: '24' },
          ],
        },
      ],
      entityTypes,
    ),
  ]

  const edges: MindMapEdge[] = [
    // Companies -> Locations
    relation('e-acme-sf', 'co-acme', 'left', 'loc-sf', 'right', 'HQ_IN'),
    relation('e-ns-nyc', 'co-northstar', 'left', 'loc-nyc', 'right', 'HQ_IN'),
    relation(
      'e-mer-lon',
      'co-meridian',
      'left',
      'loc-london',
      'right',
      'HQ_IN',
    ),
    relation('e-hel-ber', 'co-helix', 'left', 'loc-berlin', 'right', 'HQ_IN'),
    relation('e-str-tok', 'co-stratos', 'left', 'loc-tokyo', 'right', 'HQ_IN'),
    relation(
      'e-cob-tor',
      'co-cobalt',
      'left',
      'loc-toronto',
      'right',
      'HQ_IN',
    ),
    relation(
      'e-ver-aus',
      'co-verdant',
      'left',
      'loc-austin',
      'right',
      'HQ_IN',
    ),
    relation(
      'e-lat-sg',
      'co-lattice',
      'left',
      'loc-singapore',
      'right',
      'HQ_IN',
    ),
    relation('e-kes-syd', 'co-kestrel', 'left', 'loc-sydney', 'right', 'HQ_IN'),
    relation(
      'e-sol-ams',
      'co-solis',
      'left',
      'loc-amsterdam',
      'right',
      'HQ_IN',
    ),

    // People -> Companies
    relation(
      'e-elena-acme',
      'p-elena',
      'left',
      'co-acme',
      'right',
      'WORKS_AT',
    ),
    relation(
      'e-priya-ns',
      'p-priya',
      'left',
      'co-northstar',
      'right',
      'WORKS_AT',
    ),
    relation(
      'e-marcus-mer',
      'p-marcus',
      'left',
      'co-meridian',
      'right',
      'WORKS_AT',
    ),
    relation(
      'e-hannah-hel',
      'p-hannah',
      'left',
      'co-helix',
      'right',
      'WORKS_AT',
    ),
    relation(
      'e-kenji-str',
      'p-kenji',
      'left',
      'co-stratos',
      'right',
      'WORKS_AT',
    ),
    relation(
      'e-claire-cob',
      'p-claire',
      'left',
      'co-cobalt',
      'right',
      'WORKS_AT',
    ),
    relation(
      'e-tomas-ver',
      'p-tomas',
      'left',
      'co-verdant',
      'right',
      'WORKS_AT',
    ),
    relation(
      'e-nadia-lat',
      'p-nadia',
      'left',
      'co-lattice',
      'right',
      'WORKS_AT',
    ),
    relation(
      'e-liam-kes',
      'p-liam',
      'left',
      'co-kestrel',
      'right',
      'WORKS_AT',
    ),
    relation(
      'e-sofia-sol',
      'p-sofia',
      'left',
      'co-solis',
      'right',
      'WORKS_AT',
    ),

    // People -> Deals
    relation(
      'e-elena-deal',
      'p-elena',
      'right',
      'deal-renewal',
      'left',
      'SPONSORS',
    ),
    relation(
      'e-priya-deal',
      'p-priya',
      'right',
      'deal-pilot',
      'left',
      'CHAMPIONS',
    ),
    relation(
      'e-marcus-deal',
      'p-marcus',
      'right',
      'deal-clinical',
      'left',
      'SPONSORS',
    ),
    relation(
      'e-hannah-deal',
      'p-hannah',
      'right',
      'deal-fleet',
      'left',
      'CHAMPIONS',
    ),
    relation(
      'e-kenji-deal',
      'p-kenji',
      'right',
      'deal-global',
      'left',
      'APPROVES',
    ),
    relation(
      'e-claire-deal',
      'p-claire',
      'right',
      'deal-compliance',
      'left',
      'SPONSORS',
    ),
    relation(
      'e-tomas-deal',
      'p-tomas',
      'right',
      'deal-grid',
      'left',
      'EVALUATES',
    ),
    relation(
      'e-nadia-deal',
      'p-nadia',
      'right',
      'deal-genomics',
      'left',
      'CHAMPIONS',
    ),
    relation(
      'e-liam-deal',
      'p-liam',
      'right',
      'deal-supply',
      'left',
      'APPROVES',
    ),
    relation(
      'e-sofia-deal',
      'p-sofia',
      'right',
      'deal-omnichannel',
      'left',
      'SPONSORS',
    ),

    // Deals -> Products
    relation(
      'e-deal-prod-1',
      'deal-renewal',
      'right',
      'prod-cloud',
      'left',
      'INCLUDES',
    ),
    relation(
      'e-deal-prod-2',
      'deal-pilot',
      'right',
      'prod-enterprise',
      'left',
      'INCLUDES',
    ),
    relation(
      'e-deal-prod-3',
      'deal-clinical',
      'right',
      'prod-analytics',
      'left',
      'INCLUDES',
    ),
    relation(
      'e-deal-prod-4',
      'deal-fleet',
      'right',
      'prod-edge',
      'left',
      'INCLUDES',
    ),
    relation(
      'e-deal-prod-5',
      'deal-global',
      'right',
      'prod-governance',
      'left',
      'INCLUDES',
    ),
    relation(
      'e-deal-prod-6',
      'deal-compliance',
      'right',
      'prod-audit',
      'left',
      'INCLUDES',
    ),
    relation(
      'e-deal-prod-7',
      'deal-grid',
      'right',
      'prod-telemetry',
      'left',
      'INCLUDES',
    ),
    relation(
      'e-deal-prod-8',
      'deal-genomics',
      'right',
      'prod-studio',
      'left',
      'INCLUDES',
    ),
    relation(
      'e-deal-prod-9',
      'deal-supply',
      'right',
      'prod-sync',
      'left',
      'INCLUDES',
    ),
    relation(
      'e-deal-prod-10',
      'deal-omnichannel',
      'right',
      'prod-commerce',
      'left',
      'INCLUDES',
    ),
    relation(
      'e-pilot-cloud',
      'deal-pilot',
      'right',
      'prod-cloud',
      'left',
      'INCLUDES',
    ),
    relation(
      'e-global-ent',
      'deal-global',
      'right',
      'prod-enterprise',
      'left',
      'INCLUDES',
    ),

    // Intra-column relationships
    relation(
      'e-co-partner-1',
      'co-acme',
      'bottom',
      'co-northstar',
      'top',
      'PARTNERS_WITH',
    ),
    relation(
      'e-co-partner-2',
      'co-stratos',
      'bottom',
      'co-cobalt',
      'top',
      'PARTNERS_WITH',
    ),
    relation(
      'e-p-ref-1',
      'p-priya',
      'top',
      'p-elena',
      'bottom',
      'REFERRED_BY',
    ),
    relation(
      'e-prod-addon',
      'prod-audit',
      'top',
      'prod-governance',
      'bottom',
      'BUNDLED_WITH',
    ),
  ]

  return { entityTypes, nodes, edges }
}
