import type {
  EntityTypeConfig,
  MindMapDocument,
  MindMapEdge,
  MindMapNode,
} from '../model'
import { columnNodes, relation } from './builders'

export function createKnowledgeGraphDocument(): MindMapDocument {
  const entityTypes: EntityTypeConfig[] = [
    {
      type: 'entity:institution',
      label: 'Institution',
      icon: 'globe',
      color: 'pink',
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
      type: 'entity:paper',
      label: 'Paper',
      icon: 'file',
      color: 'blue',
      colorMode: 'left',
    },
    {
      type: 'entity:concept',
      label: 'Concept',
      icon: 'idea',
      color: 'yellow',
      colorMode: 'left',
    },
    {
      type: 'entity:dataset',
      label: 'Dataset',
      icon: 'database',
      color: 'purple',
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
          id: 'inst-eth',
          type: 'entity:institution',
          label: 'ETH Zurich',
          properties: [
            { key: 'country', value: 'Switzerland' },
            { key: 'lab', value: 'Geometric ML' },
          ],
        },
        {
          id: 'inst-stanford',
          type: 'entity:institution',
          label: 'Stanford University',
          properties: [
            { key: 'country', value: 'USA' },
            { key: 'lab', value: 'SNAP Group' },
          ],
        },
        {
          id: 'inst-mit',
          type: 'entity:institution',
          label: 'MIT CSAIL',
          properties: [
            { key: 'country', value: 'USA' },
            { key: 'lab', value: 'ML & Graphs' },
          ],
        },
        {
          id: 'inst-cambridge',
          type: 'entity:institution',
          label: 'University of Cambridge',
          properties: [
            { key: 'country', value: 'UK' },
            { key: 'lab', value: 'AI Lab' },
          ],
        },
        {
          id: 'inst-deepmind',
          type: 'entity:institution',
          label: 'Google DeepMind',
          properties: [
            { key: 'country', value: 'UK' },
            { key: 'lab', value: 'Graph Research' },
          ],
        },
        {
          id: 'inst-mila',
          type: 'entity:institution',
          label: 'Mila Quebec',
          properties: [
            { key: 'country', value: 'Canada' },
            { key: 'lab', value: 'Molecular AI' },
          ],
        },
        {
          id: 'inst-cmu',
          type: 'entity:institution',
          label: 'CMU LTI',
          properties: [
            { key: 'country', value: 'USA' },
            { key: 'lab', value: 'Graph Systems' },
          ],
        },
        {
          id: 'inst-berkeley',
          type: 'entity:institution',
          label: 'UC Berkeley BAIR',
          properties: [
            { key: 'country', value: 'USA' },
            { key: 'lab', value: 'Structured ML' },
          ],
        },
        {
          id: 'inst-mpg',
          type: 'entity:institution',
          label: 'Max Planck Institute',
          properties: [
            { key: 'country', value: 'Germany' },
            { key: 'lab', value: 'Intelligent Sys' },
          ],
        },
        {
          id: 'inst-tsinghua',
          type: 'entity:institution',
          label: 'Tsinghua University',
          properties: [
            { key: 'country', value: 'China' },
            { key: 'lab', value: 'KEG Lab' },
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
          id: 'a-holm',
          type: 'entity:author',
          label: 'Dr. Linnea Holm',
          properties: [
            { key: 'focus', value: 'Message Passing' },
            { key: 'hIndex', value: '48' },
          ],
        },
        {
          id: 'a-silva',
          type: 'entity:author',
          label: 'Prof. Mateo Silva',
          properties: [
            { key: 'focus', value: 'Graph Attention' },
            { key: 'hIndex', value: '62' },
          ],
        },
        {
          id: 'a-okafor',
          type: 'entity:author',
          label: 'Dr. Amina Okafor',
          properties: [
            { key: 'focus', value: 'Inductive Graphs' },
            { key: 'hIndex', value: '39' },
          ],
        },
        {
          id: 'a-takahashi',
          type: 'entity:author',
          label: 'Dr. Kenji Takahashi',
          properties: [
            { key: 'focus', value: 'Expressivity' },
            { key: 'hIndex', value: '44' },
          ],
        },
        {
          id: 'a-lindqvist',
          type: 'entity:author',
          label: 'Dr. Clara Lindqvist',
          properties: [
            { key: 'focus', value: 'Equivariant ML' },
            { key: 'hIndex', value: '51' },
          ],
        },
        {
          id: 'a-patel',
          type: 'entity:author',
          label: 'Prof. Raj Patel',
          properties: [
            { key: 'focus', value: 'Graph Transformers' },
            { key: 'hIndex', value: '57' },
          ],
        },
        {
          id: 'a-rossi',
          type: 'entity:author',
          label: 'Dr. Sofia Rossi',
          properties: [
            { key: 'focus', value: 'Temporal Graphs' },
            { key: 'hIndex', value: '35' },
          ],
        },
        {
          id: 'a-lind',
          type: 'entity:author',
          label: 'Dr. Henrik Lind',
          properties: [
            { key: 'focus', value: 'Heterophily' },
            { key: 'hIndex', value: '31' },
          ],
        },
        {
          id: 'a-zhou',
          type: 'entity:author',
          label: 'Dr. Mei-Ling Zhou',
          properties: [
            { key: 'focus', value: 'Drug Discovery' },
            { key: 'hIndex', value: '46' },
          ],
        },
        {
          id: 'a-kalu',
          type: 'entity:author',
          label: 'Dr. David Kalu',
          properties: [
            { key: 'focus', value: 'Graph Scaling' },
            { key: 'hIndex', value: '42' },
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
          id: 'p-mpnn',
          type: 'entity:paper',
          label: 'Neural Message Passing',
          properties: [
            { key: 'year', value: '2017' },
            { key: 'venue', value: 'ICML' },
          ],
        },
        {
          id: 'p-gat',
          type: 'entity:paper',
          label: 'Graph Attention Networks',
          properties: [
            { key: 'year', value: '2018' },
            { key: 'venue', value: 'ICLR' },
          ],
        },
        {
          id: 'p-graphsage',
          type: 'entity:paper',
          label: 'Inductive Rep. Learning',
          properties: [
            { key: 'year', value: '2017' },
            { key: 'venue', value: 'NeurIPS' },
          ],
        },
        {
          id: 'p-gin',
          type: 'entity:paper',
          label: 'How Powerful are GNNs?',
          properties: [
            { key: 'year', value: '2019' },
            { key: 'venue', value: 'ICLR' },
          ],
        },
        {
          id: 'p-egnn',
          type: 'entity:paper',
          label: 'E(n) Equivariant GNNs',
          properties: [
            { key: 'year', value: '2021' },
            { key: 'venue', value: 'ICML' },
          ],
        },
        {
          id: 'p-graphormer',
          type: 'entity:paper',
          label: 'Graphormer Transformers',
          properties: [
            { key: 'year', value: '2021' },
            { key: 'venue', value: 'NeurIPS' },
          ],
        },
        {
          id: 'p-tgn',
          type: 'entity:paper',
          label: 'Temporal Graph Networks',
          properties: [
            { key: 'year', value: '2020' },
            { key: 'venue', value: 'ICML' },
          ],
        },
        {
          id: 'p-hetero',
          type: 'entity:paper',
          label: 'Beyond Homophily in GNNs',
          properties: [
            { key: 'year', value: '2020' },
            { key: 'venue', value: 'NeurIPS' },
          ],
        },
        {
          id: 'p-subgraph',
          type: 'entity:paper',
          label: 'Molecular Graph Pretrain',
          properties: [
            { key: 'year', value: '2022' },
            { key: 'venue', value: 'ICLR' },
          ],
        },
        {
          id: 'p-foundation',
          type: 'entity:paper',
          label: 'Graph Foundation Models',
          properties: [
            { key: 'year', value: '2024' },
            { key: 'venue', value: 'ICML' },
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
          id: 'c-gnn',
          type: 'entity:concept',
          label: 'Graph Neural Networks',
          properties: [
            { key: 'field', value: 'Geometric DL' },
            { key: 'paradigm', value: 'Message Passing' },
          ],
        },
        {
          id: 'c-attention',
          type: 'entity:concept',
          label: 'Graph Attention',
          properties: [
            { key: 'field', value: 'Geometric DL' },
            { key: 'mechanism', value: 'Multi-Head' },
          ],
        },
        {
          id: 'c-inductive',
          type: 'entity:concept',
          label: 'Inductive Sampling',
          properties: [
            { key: 'field', value: 'Scalable GNNs' },
            { key: 'scope', value: 'Unseen Nodes' },
          ],
        },
        {
          id: 'c-wl-test',
          type: 'entity:concept',
          label: 'Weisfeiler-Leman Test',
          properties: [
            { key: 'field', value: 'Graph Theory' },
            { key: 'role', value: 'Expressivity Bound' },
          ],
        },
        {
          id: 'c-equivariance',
          type: 'entity:concept',
          label: 'E(n) Equivariance',
          properties: [
            { key: 'field', value: 'Symmetry ML' },
            { key: 'group', value: 'Rotations / Trans.' },
          ],
        },
        {
          id: 'c-positional',
          type: 'entity:concept',
          label: 'Positional Encodings',
          properties: [
            { key: 'field', value: 'Graph Transformers' },
            { key: 'basis', value: 'Laplacian Eig.' },
          ],
        },
        {
          id: 'c-temporal',
          type: 'entity:concept',
          label: 'Temporal Link Prediction',
          properties: [
            { key: 'field', value: 'Dynamic Graphs' },
            { key: 'state', value: 'Node Memory' },
          ],
        },
        {
          id: 'c-heterophily',
          type: 'entity:concept',
          label: 'Heterophilic Graphs',
          properties: [
            { key: 'field', value: 'Graph Structure' },
            { key: 'challenge', value: 'Oversmoothing' },
          ],
        },
        {
          id: 'c-molecules',
          type: 'entity:concept',
          label: 'Molecular Property Pred.',
          properties: [
            { key: 'domain', value: 'Drug Discovery' },
            { key: 'scale', value: '3D Conformers' },
          ],
        },
        {
          id: 'c-fraud',
          type: 'entity:concept',
          label: 'Fraud Ring Detection',
          properties: [
            { key: 'domain', value: 'FinTech' },
            { key: 'task', value: 'Anomaly Detection' },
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
          id: 'ds-ogb',
          type: 'entity:dataset',
          label: 'OGB Benchmark',
          properties: [
            { key: 'graphs', value: '41k+' },
            { key: 'task', value: 'Node & Link' },
          ],
        },
        {
          id: 'ds-cora',
          type: 'entity:dataset',
          label: 'Cora Citation Network',
          properties: [
            { key: 'nodes', value: '2,708' },
            { key: 'task', value: 'Node Class.' },
          ],
        },
        {
          id: 'ds-reddit',
          type: 'entity:dataset',
          label: 'Reddit Communities',
          properties: [
            { key: 'nodes', value: '232k' },
            { key: 'task', value: 'Inductive' },
          ],
        },
        {
          id: 'ds-tu',
          type: 'entity:dataset',
          label: 'TUDataset Collection',
          properties: [
            { key: 'datasets', value: '120+' },
            { key: 'task', value: 'Graph Class.' },
          ],
        },
        {
          id: 'ds-qm9',
          type: 'entity:dataset',
          label: 'QM9 Molecules',
          properties: [
            { key: 'molecules', value: '134k' },
            { key: 'task', value: 'Quantum Prop.' },
          ],
        },
        {
          id: 'ds-zinc',
          type: 'entity:dataset',
          label: 'ZINC 250K',
          properties: [
            { key: 'molecules', value: '250k' },
            { key: 'task', value: 'Regression' },
          ],
        },
        {
          id: 'ds-wiki-temp',
          type: 'entity:dataset',
          label: 'Wikipedia Temporal',
          properties: [
            { key: 'events', value: '157k' },
            { key: 'task', value: 'Dynamic Link' },
          ],
        },
        {
          id: 'ds-pubmed',
          type: 'entity:dataset',
          label: 'PubMed Graph',
          properties: [
            { key: 'nodes', value: '19,717' },
            { key: 'task', value: 'Citation' },
          ],
        },
        {
          id: 'ds-mag240m',
          type: 'entity:dataset',
          label: 'MAG240M Academic',
          properties: [
            { key: 'nodes', value: '244M' },
            { key: 'task', value: 'Large Scale' },
          ],
        },
        {
          id: 'ds-elliptic',
          type: 'entity:dataset',
          label: 'Elliptic Bitcoin Graph',
          properties: [
            { key: 'nodes', value: '203k' },
            { key: 'task', value: 'Illicit Flow' },
          ],
        },
      ],
      entityTypes,
    ),
  ]

  const edges: MindMapEdge[] = [
    // Authors -> Institutions
    relation(
      'e-holm-eth',
      'a-holm',
      'left',
      'inst-eth',
      'right',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-silva-stan',
      'a-silva',
      'left',
      'inst-stanford',
      'right',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-okafor-mit',
      'a-okafor',
      'left',
      'inst-mit',
      'right',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-taka-cam',
      'a-takahashi',
      'left',
      'inst-cambridge',
      'right',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-lindq-dm',
      'a-lindqvist',
      'left',
      'inst-deepmind',
      'right',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-patel-mila',
      'a-patel',
      'left',
      'inst-mila',
      'right',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-rossi-cmu',
      'a-rossi',
      'left',
      'inst-cmu',
      'right',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-lind-berk',
      'a-lind',
      'left',
      'inst-berkeley',
      'right',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-zhou-mpg',
      'a-zhou',
      'left',
      'inst-mpg',
      'right',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-kalu-tsing',
      'a-kalu',
      'left',
      'inst-tsinghua',
      'right',
      'AFFILIATED_WITH',
    ),

    // Authors -> Papers
    relation('e-holm-mpnn', 'a-holm', 'right', 'p-mpnn', 'left', 'AUTHORED'),
    relation('e-silva-gat', 'a-silva', 'right', 'p-gat', 'left', 'AUTHORED'),
    relation(
      'e-okafor-sage',
      'a-okafor',
      'right',
      'p-graphsage',
      'left',
      'AUTHORED',
    ),
    relation('e-taka-gin', 'a-takahashi', 'right', 'p-gin', 'left', 'AUTHORED'),
    relation(
      'e-lindq-egnn',
      'a-lindqvist',
      'right',
      'p-egnn',
      'left',
      'AUTHORED',
    ),
    relation(
      'e-patel-gformer',
      'a-patel',
      'right',
      'p-graphormer',
      'left',
      'AUTHORED',
    ),
    relation('e-rossi-tgn', 'a-rossi', 'right', 'p-tgn', 'left', 'AUTHORED'),
    relation(
      'e-lind-hetero',
      'a-lind',
      'right',
      'p-hetero',
      'left',
      'AUTHORED',
    ),
    relation(
      'e-zhou-sub',
      'a-zhou',
      'right',
      'p-subgraph',
      'left',
      'AUTHORED',
    ),
    relation(
      'e-kalu-found',
      'a-kalu',
      'right',
      'p-foundation',
      'left',
      'AUTHORED',
    ),

    // Papers -> Concepts
    relation('e-mpnn-gnn', 'p-mpnn', 'right', 'c-gnn', 'left', 'FORMALIZES'),
    relation(
      'e-gat-att',
      'p-gat',
      'right',
      'c-attention',
      'left',
      'INTRODUCES',
    ),
    relation(
      'e-sage-ind',
      'p-graphsage',
      'right',
      'c-inductive',
      'left',
      'INTRODUCES',
    ),
    relation('e-gin-wl', 'p-gin', 'right', 'c-wl-test', 'left', 'ANALYZES'),
    relation(
      'e-egnn-eq',
      'p-egnn',
      'right',
      'c-equivariance',
      'left',
      'FORMALIZES',
    ),
    relation(
      'e-gformer-pos',
      'p-graphormer',
      'right',
      'c-positional',
      'left',
      'INTRODUCES',
    ),
    relation(
      'e-tgn-temp',
      'p-tgn',
      'right',
      'c-temporal',
      'left',
      'FORMALIZES',
    ),
    relation(
      'e-het-het',
      'p-hetero',
      'right',
      'c-heterophily',
      'left',
      'ANALYZES',
    ),
    relation(
      'e-sub-mol',
      'p-subgraph',
      'right',
      'c-molecules',
      'left',
      'APPLIED_TO',
    ),
    relation(
      'e-found-fraud',
      'p-foundation',
      'right',
      'c-fraud',
      'left',
      'APPLIED_TO',
    ),
    relation('e-gat-gnn', 'p-gat', 'right', 'c-gnn', 'left', 'EXTENDS'),

    // Concepts -> Datasets
    relation('e-gnn-ogb', 'c-gnn', 'right', 'ds-ogb', 'left', 'EVALUATED_ON'),
    relation(
      'e-att-cora',
      'c-attention',
      'right',
      'ds-cora',
      'left',
      'EVALUATED_ON',
    ),
    relation(
      'e-ind-reddit',
      'c-inductive',
      'right',
      'ds-reddit',
      'left',
      'EVALUATED_ON',
    ),
    relation('e-wl-tu', 'c-wl-test', 'right', 'ds-tu', 'left', 'EVALUATED_ON'),
    relation(
      'e-eq-qm9',
      'c-equivariance',
      'right',
      'ds-qm9',
      'left',
      'EVALUATED_ON',
    ),
    relation(
      'e-pos-zinc',
      'c-positional',
      'right',
      'ds-zinc',
      'left',
      'EVALUATED_ON',
    ),
    relation(
      'e-temp-wiki',
      'c-temporal',
      'right',
      'ds-wiki-temp',
      'left',
      'EVALUATED_ON',
    ),
    relation(
      'e-het-pub',
      'c-heterophily',
      'right',
      'ds-pubmed',
      'left',
      'EVALUATED_ON',
    ),
    relation(
      'e-mol-mag',
      'c-molecules',
      'right',
      'ds-mag240m',
      'left',
      'SCALED_WITH',
    ),
    relation(
      'e-fraud-ell',
      'c-fraud',
      'right',
      'ds-elliptic',
      'left',
      'EVALUATED_ON',
    ),

    // Intra-column citations & conceptual links
    relation('e-gat-mpnn', 'p-gat', 'top', 'p-mpnn', 'bottom', 'CITES'),
    relation('e-gin-sage', 'p-gin', 'top', 'p-graphsage', 'bottom', 'CITES'),
    relation(
      'e-gformer-egnn',
      'p-graphormer',
      'top',
      'p-egnn',
      'bottom',
      'CITES',
    ),
    relation(
      'e-found-sub',
      'p-foundation',
      'top',
      'p-subgraph',
      'bottom',
      'CITES',
    ),
    relation(
      'e-c-att-gnn',
      'c-attention',
      'top',
      'c-gnn',
      'bottom',
      'EXTENDS',
    ),
    relation(
      'e-c-fraud-mol',
      'c-molecules',
      'bottom',
      'c-fraud',
      'top',
      'SHARES_METHODS',
    ),
  ]

  return { entityTypes, nodes, edges }
}
