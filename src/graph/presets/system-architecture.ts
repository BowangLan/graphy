import type {
  EntityTypeConfig,
  MindMapDocument,
  MindMapEdge,
  MindMapNode,
} from '../model'
import { columnNodes, relation } from './builders'

export function createSystemArchitectureDocument(): MindMapDocument {
  const entityTypes: EntityTypeConfig[] = [
    {
      type: 'entity:team',
      label: 'Team',
      icon: 'people',
      color: 'teal',
      colorMode: 'left',
    },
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
  ]

  const totalCols = 5

  // Realistic distribution: 6 teams, 5 gateways, 14 services, 10 databases, 8 queues
  const nodes: MindMapNode[] = [
    ...columnNodes(
      0,
      totalCols,
      [
        {
          id: 'team-platform',
          type: 'entity:team',
          label: 'Platform Team',
          properties: [
            { key: 'lead', value: 'Maya Chen' },
            { key: 'size', value: '11' },
          ],
        },
        {
          id: 'team-identity',
          type: 'entity:team',
          label: 'Identity & Security',
          properties: [
            { key: 'lead', value: 'Soren Lind' },
            { key: 'size', value: '8' },
          ],
        },
        {
          id: 'team-commerce',
          type: 'entity:team',
          label: 'Commerce Team',
          properties: [
            { key: 'lead', value: 'Devon Brooks' },
            { key: 'size', value: '14' },
          ],
        },
        {
          id: 'team-payments',
          type: 'entity:team',
          label: 'Payments & Risk',
          properties: [
            { key: 'lead', value: 'Nadia Osei' },
            { key: 'size', value: '9' },
          ],
        },
        {
          id: 'team-discovery',
          type: 'entity:team',
          label: 'Search & Discovery',
          properties: [
            { key: 'lead', value: 'Aisha Patel' },
            { key: 'size', value: '10' },
          ],
        },
        {
          id: 'team-data',
          type: 'entity:team',
          label: 'Data & Messaging',
          properties: [
            { key: 'lead', value: 'Liam Murphy' },
            { key: 'size', value: '12' },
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
          id: 'gw-edge',
          type: 'entity:gateway',
          label: 'Public API Gateway',
          properties: [
            { key: 'protocol', value: 'HTTPS / gRPC' },
            { key: 'sla', value: '99.99%' },
          ],
        },
        {
          id: 'gw-mobile',
          type: 'entity:gateway',
          label: 'Mobile BFF Gateway',
          properties: [
            { key: 'protocol', value: 'GraphQL' },
            { key: 'clients', value: 'iOS / Android' },
          ],
        },
        {
          id: 'gw-webhook',
          type: 'entity:gateway',
          label: 'Webhook Ingress',
          properties: [
            { key: 'protocol', value: 'HTTPS' },
            { key: 'verify', value: 'HMAC-SHA256' },
          ],
        },
        {
          id: 'gw-partner',
          type: 'entity:gateway',
          label: 'Partner API Gateway',
          properties: [
            { key: 'protocol', value: 'mTLS / REST' },
            { key: 'rateLimit', value: '5k rpm' },
          ],
        },
        {
          id: 'gw-admin',
          type: 'entity:gateway',
          label: 'Admin Portal Gateway',
          properties: [
            { key: 'protocol', value: 'Zero-Trust IAP' },
            { key: 'mfa', value: 'Required' },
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
          id: 'svc-auth',
          type: 'entity:service',
          label: 'Auth Service',
          properties: [
            { key: 'runtime', value: 'Go 1.24' },
            { key: 'tier', value: 'Tier 0' },
          ],
        },
        {
          id: 'svc-users',
          type: 'entity:service',
          label: 'User Profile Svc',
          properties: [
            { key: 'runtime', value: 'Go 1.24' },
            { key: 'replicas', value: '8' },
          ],
        },
        {
          id: 'svc-permissions',
          type: 'entity:service',
          label: 'RBAC Policy Svc',
          properties: [
            { key: 'runtime', value: 'Rust' },
            { key: 'tier', value: 'Tier 0' },
          ],
        },
        {
          id: 'svc-cart',
          type: 'entity:service',
          label: 'Cart Service',
          properties: [
            { key: 'runtime', value: 'TypeScript' },
            { key: 'replicas', value: '10' },
          ],
        },
        {
          id: 'svc-orders',
          type: 'entity:service',
          label: 'Orders Service',
          properties: [
            { key: 'runtime', value: 'TypeScript' },
            { key: 'replicas', value: '12' },
          ],
        },
        {
          id: 'svc-inventory',
          type: 'entity:service',
          label: 'Inventory Service',
          properties: [
            { key: 'runtime', value: 'Go 1.24' },
            { key: 'replicas', value: '10' },
          ],
        },
        {
          id: 'svc-shipping',
          type: 'entity:service',
          label: 'Fulfillment Svc',
          properties: [
            { key: 'runtime', value: 'Go 1.24' },
            { key: 'carriers', value: '6' },
          ],
        },
        {
          id: 'svc-billing',
          type: 'entity:service',
          label: 'Billing Service',
          properties: [
            { key: 'runtime', value: 'Rust' },
            { key: 'pci', value: 'Scoped' },
          ],
        },
        {
          id: 'svc-fraud',
          type: 'entity:service',
          label: 'Fraud Detection Svc',
          properties: [
            { key: 'runtime', value: 'Rust' },
            { key: 'p99', value: '12ms' },
          ],
        },
        {
          id: 'svc-catalog',
          type: 'entity:service',
          label: 'Catalog Service',
          properties: [
            { key: 'runtime', value: 'TypeScript' },
            { key: 'replicas', value: '14' },
          ],
        },
        {
          id: 'svc-search',
          type: 'entity:service',
          label: 'Search Service',
          properties: [
            { key: 'runtime', value: 'Rust' },
            { key: 'p99', value: '24ms' },
          ],
        },
        {
          id: 'svc-recs',
          type: 'entity:service',
          label: 'Recommendations Svc',
          properties: [
            { key: 'runtime', value: 'Python / ONNX' },
            { key: 'p99', value: '18ms' },
          ],
        },
        {
          id: 'svc-notify',
          type: 'entity:service',
          label: 'Notification Service',
          properties: [
            { key: 'runtime', value: 'Elixir' },
            { key: 'channels', value: 'Email / Push' },
          ],
        },
        {
          id: 'svc-analytics',
          type: 'entity:service',
          label: 'Analytics Ingest Svc',
          properties: [
            { key: 'runtime', value: 'Go 1.24' },
            { key: 'throughput', value: '85k/s' },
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
          id: 'db-users',
          type: 'entity:database',
          label: 'Users DB',
          properties: [
            { key: 'engine', value: 'Postgres 16' },
            { key: 'region', value: 'us-east-1' },
          ],
        },
        {
          id: 'db-sessions',
          type: 'entity:database',
          label: 'Sessions & Cart Cache',
          properties: [
            { key: 'engine', value: 'Valkey Cluster' },
            { key: 'ttl', value: '24h' },
          ],
        },
        {
          id: 'db-orders',
          type: 'entity:database',
          label: 'Orders DB',
          properties: [
            { key: 'engine', value: 'Postgres 16' },
            { key: 'shards', value: '4' },
          ],
        },
        {
          id: 'db-inventory',
          type: 'entity:database',
          label: 'Inventory DB',
          properties: [
            { key: 'engine', value: 'Postgres 16' },
            { key: 'replicas', value: '3' },
          ],
        },
        {
          id: 'db-ledger',
          type: 'entity:database',
          label: 'Ledger DB',
          properties: [
            { key: 'engine', value: 'CockroachDB' },
            { key: 'mode', value: 'Multi-region' },
          ],
        },
        {
          id: 'db-risk',
          type: 'entity:database',
          label: 'Risk Rules DB',
          properties: [
            { key: 'engine', value: 'Postgres 16' },
            { key: 'audit', value: 'Immutable' },
          ],
        },
        {
          id: 'db-catalog',
          type: 'entity:database',
          label: 'Catalog DB',
          properties: [
            { key: 'engine', value: 'Postgres 16' },
            { key: 'skus', value: '4.2M' },
          ],
        },
        {
          id: 'db-search',
          type: 'entity:database',
          label: 'Search Index',
          properties: [
            { key: 'engine', value: 'OpenSearch' },
            { key: 'shards', value: '16' },
          ],
        },
        {
          id: 'db-features',
          type: 'entity:database',
          label: 'Feature Store',
          properties: [
            { key: 'engine', value: 'Redis / Parquet' },
            { key: 'features', value: '640' },
          ],
        },
        {
          id: 'db-warehouse',
          type: 'entity:database',
          label: 'Analytics Warehouse',
          properties: [
            { key: 'engine', value: 'ClickHouse' },
            { key: 'retention', value: '365d' },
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
          id: 'q-auth-audit',
          type: 'entity:queue',
          label: 'Auth Audit Stream',
          properties: [
            { key: 'broker', value: 'Kafka' },
            { key: 'retention', value: '30d' },
          ],
        },
        {
          id: 'q-events',
          type: 'entity:queue',
          label: 'Order Events',
          properties: [
            { key: 'broker', value: 'Kafka' },
            { key: 'partitions', value: '24' },
          ],
        },
        {
          id: 'q-stock',
          type: 'entity:queue',
          label: 'Stock Adjustments',
          properties: [
            { key: 'broker', value: 'Kafka' },
            { key: 'retention', value: '14d' },
          ],
        },
        {
          id: 'q-settlements',
          type: 'entity:queue',
          label: 'Payment Settlements',
          properties: [
            { key: 'broker', value: 'Kafka' },
            { key: 'partitions', value: '12' },
          ],
        },
        {
          id: 'q-fraud-alerts',
          type: 'entity:queue',
          label: 'Fraud Alerts Topic',
          properties: [
            { key: 'broker', value: 'Kafka' },
            { key: 'priority', value: 'High' },
          ],
        },
        {
          id: 'q-catalog-sync',
          type: 'entity:queue',
          label: 'Catalog Sync Topic',
          properties: [
            { key: 'broker', value: 'Kafka' },
            { key: 'compacted', value: 'Yes' },
          ],
        },
        {
          id: 'q-dispatch',
          type: 'entity:queue',
          label: 'Email & Push Queue',
          properties: [
            { key: 'broker', value: 'SQS' },
            { key: 'dlq', value: 'Enabled' },
          ],
        },
        {
          id: 'q-clickstream',
          type: 'entity:queue',
          label: 'Clickstream Topic',
          properties: [
            { key: 'broker', value: 'Kafka' },
            { key: 'throughput', value: '85k/s' },
          ],
        },
      ],
      entityTypes,
    ),
  ]

  const edges: MindMapEdge[] = [
    // Teams -> Gateways (realistic many-to-many ownership)
    relation('e-plat-gw', 'team-platform', 'right', 'gw-edge', 'left', 'OWNS'),
    relation(
      'e-plat-mob',
      'team-platform',
      'right',
      'gw-mobile',
      'left',
      'OWNS',
    ),
    relation('e-id-admin', 'team-identity', 'right', 'gw-admin', 'left', 'OWNS'),
    relation(
      'e-pay-wh',
      'team-payments',
      'right',
      'gw-webhook',
      'left',
      'OWNS',
    ),
    relation(
      'e-comm-part',
      'team-commerce',
      'right',
      'gw-partner',
      'left',
      'OWNS',
    ),
    relation(
      'e-disc-edge',
      'team-discovery',
      'right',
      'gw-edge',
      'left',
      'CONFIGURES',
    ),
    relation(
      'e-data-part',
      'team-data',
      'right',
      'gw-partner',
      'left',
      'MONITORS',
    ),

    // Gateways -> Services (fan-out; internal services have no direct gateway)
    relation('e-edge-auth', 'gw-edge', 'right', 'svc-auth', 'left', 'ROUTES_TO'),
    relation(
      'e-edge-users',
      'gw-edge',
      'right',
      'svc-users',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-edge-orders',
      'gw-edge',
      'right',
      'svc-orders',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-edge-catalog',
      'gw-edge',
      'right',
      'svc-catalog',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-edge-search',
      'gw-edge',
      'right',
      'svc-search',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-mob-cart',
      'gw-mobile',
      'right',
      'svc-cart',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-mob-recs',
      'gw-mobile',
      'right',
      'svc-recs',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-mob-analytics',
      'gw-mobile',
      'right',
      'svc-analytics',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-wh-billing',
      'gw-webhook',
      'right',
      'svc-billing',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-wh-ship',
      'gw-webhook',
      'right',
      'svc-shipping',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-part-inv',
      'gw-partner',
      'right',
      'svc-inventory',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-part-cat',
      'gw-partner',
      'right',
      'svc-catalog',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-adm-rbac',
      'gw-admin',
      'right',
      'svc-permissions',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-adm-fraud',
      'gw-admin',
      'right',
      'svc-fraud',
      'left',
      'ROUTES_TO',
    ),

    // Internal Service-to-Service calls
    relation('e-auth-users', 'svc-auth', 'right', 'svc-users', 'left', 'CALLS'),
    relation(
      'e-users-rbac',
      'svc-users',
      'right',
      'svc-permissions',
      'left',
      'CHECKS',
    ),
    relation(
      'e-cart-orders',
      'svc-cart',
      'right',
      'svc-orders',
      'left',
      'SUBMITS_TO',
    ),
    relation(
      'e-orders-inv',
      'svc-orders',
      'right',
      'svc-inventory',
      'left',
      'RESERVES',
    ),
    relation(
      'e-inv-ship',
      'svc-inventory',
      'right',
      'svc-shipping',
      'left',
      'DISPATCHES',
    ),
    relation(
      'e-bill-fraud',
      'svc-billing',
      'right',
      'svc-fraud',
      'left',
      'SCORES_WITH',
    ),
    relation(
      'e-search-recs',
      'svc-search',
      'right',
      'svc-recs',
      'left',
      'RANKS_WITH',
    ),

    // Services -> Databases (shared DBs and read/write patterns)
    relation('e-auth-db', 'svc-auth', 'right', 'db-users', 'left', 'READS'),
    relation('e-users-db', 'svc-users', 'right', 'db-users', 'left', 'WRITES'),
    relation(
      'e-auth-sess',
      'svc-auth',
      'right',
      'db-sessions',
      'left',
      'WRITES',
    ),
    relation(
      'e-rbac-users',
      'svc-permissions',
      'right',
      'db-users',
      'left',
      'READS',
    ),
    relation(
      'e-cart-sess',
      'svc-cart',
      'right',
      'db-sessions',
      'left',
      'WRITES',
    ),
    relation(
      'e-orders-db',
      'svc-orders',
      'right',
      'db-orders',
      'left',
      'WRITES',
    ),
    relation(
      'e-inv-db',
      'svc-inventory',
      'right',
      'db-inventory',
      'left',
      'WRITES',
    ),
    relation(
      'e-ship-orders',
      'svc-shipping',
      'right',
      'db-orders',
      'left',
      'UPDATES',
    ),
    relation(
      'e-bill-ledger',
      'svc-billing',
      'right',
      'db-ledger',
      'left',
      'WRITES',
    ),
    relation('e-fraud-risk', 'svc-fraud', 'right', 'db-risk', 'left', 'READS'),
    relation(
      'e-fraud-feat',
      'svc-fraud',
      'right',
      'db-features',
      'left',
      'READS',
    ),
    relation(
      'e-cat-db',
      'svc-catalog',
      'right',
      'db-catalog',
      'left',
      'WRITES',
    ),
    relation(
      'e-search-idx',
      'svc-search',
      'right',
      'db-search',
      'left',
      'QUERIES',
    ),
    relation(
      'e-recs-feat',
      'svc-recs',
      'right',
      'db-features',
      'left',
      'READS',
    ),
    relation(
      'e-notify-users',
      'svc-notify',
      'right',
      'db-users',
      'left',
      'READS',
    ),
    relation(
      'e-ana-wh',
      'svc-analytics',
      'right',
      'db-warehouse',
      'left',
      'WRITES',
    ),

    // Databases -> Queues (CDC / outbox / event streams)
    relation(
      'e-users-audit',
      'db-users',
      'right',
      'q-auth-audit',
      'left',
      'STREAMS_TO',
    ),
    relation(
      'e-orders-q',
      'db-orders',
      'right',
      'q-events',
      'left',
      'PUBLISHES',
    ),
    relation(
      'e-inv-q',
      'db-inventory',
      'right',
      'q-stock',
      'left',
      'STREAMS_TO',
    ),
    relation(
      'e-ledger-q',
      'db-ledger',
      'right',
      'q-settlements',
      'left',
      'PUBLISHES',
    ),
    relation(
      'e-risk-q',
      'db-risk',
      'right',
      'q-fraud-alerts',
      'left',
      'EMITS_TO',
    ),
    relation(
      'e-cat-q',
      'db-catalog',
      'right',
      'q-catalog-sync',
      'left',
      'STREAMS_TO',
    ),
    relation(
      'e-q-cat-search',
      'q-catalog-sync',
      'right',
      'db-search',
      'left',
      'INDEXES_INTO',
    ),
    relation(
      'e-wh-click',
      'q-clickstream',
      'right',
      'db-warehouse',
      'left',
      'SINKS_TO',
    ),
    relation(
      'e-q-events-disp',
      'q-events',
      'right',
      'q-dispatch',
      'left',
      'TRIGGERS',
    ),
    relation(
      'e-q-events-settle',
      'q-events',
      'right',
      'q-settlements',
      'left',
      'TRIGGERS',
    ),
  ]

  return { entityTypes, nodes, edges }
}
