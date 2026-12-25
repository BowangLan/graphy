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
            { key: 'size', value: '9' },
          ],
        },
        {
          id: 'team-identity',
          type: 'entity:team',
          label: 'Identity Team',
          properties: [
            { key: 'lead', value: 'Soren Lind' },
            { key: 'size', value: '6' },
          ],
        },
        {
          id: 'team-commerce',
          type: 'entity:team',
          label: 'Commerce Team',
          properties: [
            { key: 'lead', value: 'Devon Brooks' },
            { key: 'size', value: '11' },
          ],
        },
        {
          id: 'team-payments',
          type: 'entity:team',
          label: 'Payments Team',
          properties: [
            { key: 'lead', value: 'Nadia Osei' },
            { key: 'size', value: '8' },
          ],
        },
        {
          id: 'team-fulfillment',
          type: 'entity:team',
          label: 'Fulfillment Team',
          properties: [
            { key: 'lead', value: 'Carlos Vega' },
            { key: 'size', value: '7' },
          ],
        },
        {
          id: 'team-catalog',
          type: 'entity:team',
          label: 'Catalog Team',
          properties: [
            { key: 'lead', value: 'Aisha Patel' },
            { key: 'size', value: '8' },
          ],
        },
        {
          id: 'team-analytics',
          type: 'entity:team',
          label: 'Analytics Team',
          properties: [
            { key: 'lead', value: 'Liam Murphy' },
            { key: 'size', value: '10' },
          ],
        },
        {
          id: 'team-messaging',
          type: 'entity:team',
          label: 'Messaging Team',
          properties: [
            { key: 'lead', value: 'Yuki Sato' },
            { key: 'size', value: '5' },
          ],
        },
        {
          id: 'team-ml',
          type: 'entity:team',
          label: 'Applied ML Team',
          properties: [
            { key: 'lead', value: 'Elena Popov' },
            { key: 'size', value: '9' },
          ],
        },
        {
          id: 'team-security',
          type: 'entity:team',
          label: 'Security Team',
          properties: [
            { key: 'lead', value: 'Marcus Cole' },
            { key: 'size', value: '7' },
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
          id: 'gw-auth',
          type: 'entity:gateway',
          label: 'Auth Edge Proxy',
          properties: [
            { key: 'protocol', value: 'OIDC / OAuth2' },
            { key: 'waf', value: 'Enabled' },
          ],
        },
        {
          id: 'gw-checkout',
          type: 'entity:gateway',
          label: 'Checkout Edge Proxy',
          properties: [
            { key: 'protocol', value: 'HTTPS' },
            { key: 'sla', value: '99.99%' },
          ],
        },
        {
          id: 'gw-webhook',
          type: 'entity:gateway',
          label: 'Payment Webhooks',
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
          id: 'gw-search',
          type: 'entity:gateway',
          label: 'Search Edge Proxy',
          properties: [
            { key: 'protocol', value: 'HTTP/3' },
            { key: 'cache', value: 'CDN Edge' },
          ],
        },
        {
          id: 'gw-telemetry',
          type: 'entity:gateway',
          label: 'Telemetry Collector',
          properties: [
            { key: 'protocol', value: 'OTLP / gRPC' },
            { key: 'ingest', value: '120k/s' },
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
          id: 'gw-graphql',
          type: 'entity:gateway',
          label: 'GraphQL Federation',
          properties: [
            { key: 'protocol', value: 'Apollo Router' },
            { key: 'subgraphs', value: '14' },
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
          id: 'svc-identity',
          type: 'entity:service',
          label: 'Identity Service',
          properties: [
            { key: 'runtime', value: 'Go 1.24' },
            { key: 'replicas', value: '8' },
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
          id: 'svc-billing',
          type: 'entity:service',
          label: 'Billing Service',
          properties: [
            { key: 'runtime', value: 'Rust' },
            { key: 'pci', value: 'Scoped' },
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
          id: 'svc-catalog',
          type: 'entity:service',
          label: 'Catalog Service',
          properties: [
            { key: 'runtime', value: 'TypeScript' },
            { key: 'replicas', value: '14' },
          ],
        },
        {
          id: 'svc-analytics',
          type: 'entity:service',
          label: 'Analytics Service',
          properties: [
            { key: 'runtime', value: 'Python 3.13' },
            { key: 'mode', value: 'Streaming' },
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
          id: 'svc-recs',
          type: 'entity:service',
          label: 'Recommendations Svc',
          properties: [
            { key: 'runtime', value: 'Python / ONNX' },
            { key: 'p99', value: '18ms' },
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
          label: 'Sessions Store',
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
          id: 'db-ledger',
          type: 'entity:database',
          label: 'Ledger DB',
          properties: [
            { key: 'engine', value: 'CockroachDB' },
            { key: 'mode', value: 'Multi-region' },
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
          id: 'db-catalog',
          type: 'entity:database',
          label: 'Catalog Index',
          properties: [
            { key: 'engine', value: 'OpenSearch' },
            { key: 'docs', value: '4.2M' },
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
        {
          id: 'db-notify',
          type: 'entity:database',
          label: 'Notification Log',
          properties: [
            { key: 'engine', value: 'DynamoDB' },
            { key: 'ttl', value: '90d' },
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
          id: 'db-risk',
          type: 'entity:database',
          label: 'Risk Rules DB',
          properties: [
            { key: 'engine', value: 'Postgres 16' },
            { key: 'audit', value: 'Immutable' },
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
          id: 'q-session-exp',
          type: 'entity:queue',
          label: 'Session Expiry Queue',
          properties: [
            { key: 'broker', value: 'SQS' },
            { key: 'consumers', value: '4' },
          ],
        },
        {
          id: 'q-events',
          type: 'entity:queue',
          label: 'Order Events',
          properties: [
            { key: 'broker', value: 'Kafka' },
            { key: 'retention', value: '7d' },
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
          id: 'q-stock',
          type: 'entity:queue',
          label: 'Stock Adjustments',
          properties: [
            { key: 'broker', value: 'Kafka' },
            { key: 'retention', value: '14d' },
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
          id: 'q-clickstream',
          type: 'entity:queue',
          label: 'Clickstream Topic',
          properties: [
            { key: 'broker', value: 'Kafka' },
            { key: 'throughput', value: '85k/s' },
          ],
        },
        {
          id: 'q-dispatch',
          type: 'entity:queue',
          label: 'Email Dispatch Queue',
          properties: [
            { key: 'broker', value: 'SQS' },
            { key: 'dlq', value: 'Enabled' },
          ],
        },
        {
          id: 'q-training',
          type: 'entity:queue',
          label: 'Model Training Queue',
          properties: [
            { key: 'broker', value: 'Kafka' },
            { key: 'cadence', value: 'Hourly' },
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
      ],
      entityTypes,
    ),
  ]

  const edges: MindMapEdge[] = [
    // Teams -> Gateways
    relation('e-plat-gw', 'team-platform', 'right', 'gw-edge', 'left', 'OWNS'),
    relation('e-id-gw', 'team-identity', 'right', 'gw-auth', 'left', 'OWNS'),
    relation(
      'e-comm-gw',
      'team-commerce',
      'right',
      'gw-checkout',
      'left',
      'OWNS',
    ),
    relation(
      'e-pay-gw',
      'team-payments',
      'right',
      'gw-webhook',
      'left',
      'OWNS',
    ),
    relation(
      'e-fulf-gw',
      'team-fulfillment',
      'right',
      'gw-partner',
      'left',
      'OWNS',
    ),
    relation('e-cat-gw', 'team-catalog', 'right', 'gw-search', 'left', 'OWNS'),
    relation(
      'e-ana-gw',
      'team-analytics',
      'right',
      'gw-telemetry',
      'left',
      'OWNS',
    ),
    relation(
      'e-msg-gw',
      'team-messaging',
      'right',
      'gw-mobile',
      'left',
      'OWNS',
    ),
    relation('e-ml-gw', 'team-ml', 'right', 'gw-graphql', 'left', 'OWNS'),
    relation('e-sec-gw', 'team-security', 'right', 'gw-admin', 'left', 'OWNS'),

    // Gateways -> Services
    relation(
      'e-gw-auth',
      'gw-edge',
      'right',
      'svc-auth',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-gw-id',
      'gw-auth',
      'right',
      'svc-identity',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-gw-orders',
      'gw-checkout',
      'right',
      'svc-orders',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-gw-billing',
      'gw-webhook',
      'right',
      'svc-billing',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-gw-inv',
      'gw-partner',
      'right',
      'svc-inventory',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-gw-cat',
      'gw-search',
      'right',
      'svc-catalog',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-gw-ana',
      'gw-telemetry',
      'right',
      'svc-analytics',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-gw-notify',
      'gw-mobile',
      'right',
      'svc-notify',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-gw-recs',
      'gw-graphql',
      'right',
      'svc-recs',
      'left',
      'ROUTES_TO',
    ),
    relation(
      'e-gw-fraud',
      'gw-admin',
      'right',
      'svc-fraud',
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
      'e-gql-catalog',
      'gw-graphql',
      'right',
      'svc-catalog',
      'left',
      'ROUTES_TO',
    ),

    // Services -> Databases
    relation('e-auth-db', 'svc-auth', 'right', 'db-users', 'left', 'READS'),
    relation(
      'e-id-db',
      'svc-identity',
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
      'e-billing-db',
      'svc-billing',
      'right',
      'db-ledger',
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
      'e-cat-db',
      'svc-catalog',
      'right',
      'db-catalog',
      'left',
      'READS',
    ),
    relation(
      'e-ana-db',
      'svc-analytics',
      'right',
      'db-warehouse',
      'left',
      'WRITES',
    ),
    relation(
      'e-notify-db',
      'svc-notify',
      'right',
      'db-notify',
      'left',
      'WRITES',
    ),
    relation(
      'e-recs-db',
      'svc-recs',
      'right',
      'db-features',
      'left',
      'READS',
    ),
    relation(
      'e-fraud-db',
      'svc-fraud',
      'right',
      'db-risk',
      'left',
      'READS',
    ),
    relation(
      'e-id-users',
      'svc-identity',
      'right',
      'db-users',
      'left',
      'WRITES',
    ),

    // Databases -> Queues (CDC / Outbox)
    relation(
      'e-users-q',
      'db-users',
      'right',
      'q-auth-audit',
      'left',
      'STREAMS_TO',
    ),
    relation(
      'e-sess-q',
      'db-sessions',
      'right',
      'q-session-exp',
      'left',
      'EMITS_TO',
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
      'e-ledger-q',
      'db-ledger',
      'right',
      'q-settlements',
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
      'e-cat-q',
      'db-catalog',
      'right',
      'q-catalog-sync',
      'left',
      'STREAMS_TO',
    ),
    relation(
      'e-wh-q',
      'db-warehouse',
      'right',
      'q-clickstream',
      'left',
      'INGESTS_FROM',
    ),
    relation(
      'e-notify-q',
      'db-notify',
      'right',
      'q-dispatch',
      'left',
      'PUBLISHES',
    ),
    relation(
      'e-feat-q',
      'db-features',
      'right',
      'q-training',
      'left',
      'STREAMS_TO',
    ),
    relation(
      'e-risk-q',
      'db-risk',
      'right',
      'q-fraud-alerts',
      'left',
      'EMITS_TO',
    ),

    // Intra-column service calls & queue triggers
    relation(
      'e-auth-id',
      'svc-auth',
      'bottom',
      'svc-identity',
      'top',
      'CALLS',
    ),
    relation(
      'e-orders-billing',
      'svc-orders',
      'bottom',
      'svc-billing',
      'top',
      'CALLS',
    ),
    relation(
      'e-billing-inv',
      'svc-billing',
      'bottom',
      'svc-inventory',
      'top',
      'RESERVES',
    ),
    relation(
      'e-recs-fraud',
      'svc-recs',
      'bottom',
      'svc-fraud',
      'top',
      'SCORES_WITH',
    ),
    relation(
      'e-q-events-settle',
      'q-events',
      'bottom',
      'q-settlements',
      'top',
      'TRIGGERS',
    ),
    relation(
      'e-q-train-fraud',
      'q-training',
      'bottom',
      'q-fraud-alerts',
      'top',
      'FEEDS',
    ),
  ]

  return { entityTypes, nodes, edges }
}
