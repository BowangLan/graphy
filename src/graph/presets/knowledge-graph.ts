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
      attributes: [
        { key: 'country', kind: 'text' },
        { key: 'lab', kind: 'text' },
      ],
      icon: 'globe',
      color: 'pink',
      colorMode: 'left',
    },
    {
      type: 'entity:author',
      label: 'Author',
      attributes: [
        { key: 'focus', kind: 'text' },
        { key: 'hIndex', kind: 'number' },
      ],
      icon: 'person',
      color: 'teal',
      colorMode: 'left',
    },
    {
      type: 'entity:paper',
      label: 'Paper',
      attributes: [
        { key: 'year', kind: 'number' },
        { key: 'venue', kind: 'singleChoice', options: ['ICML', 'ICLR', 'NeurIPS'] },
      ],
      icon: 'file',
      color: 'blue',
      colorMode: 'left',
    },
    {
      type: 'entity:concept',
      label: 'Concept',
      attributes: [
        { key: 'field', kind: 'text' },
        { key: 'paradigm', kind: 'text' },
        { key: 'scope', kind: 'text' },
        { key: 'mechanism', kind: 'text' },
        { key: 'role', kind: 'text' },
        { key: 'state', kind: 'text' },
        { key: 'challenge', kind: 'text' },
        { key: 'group', kind: 'text' },
        { key: 'basis', kind: 'text' },
        { key: 'domain', kind: 'text' },
        { key: 'scale', kind: 'text' },
      ],
      icon: 'idea',
      color: 'yellow',
      colorMode: 'left',
    },
    {
      type: 'entity:dataset',
      label: 'Dataset',
      attributes: [
        { key: 'graphs', kind: 'number' },
        { key: 'task', kind: 'text' },
        { key: 'nodes', kind: 'number' },
        { key: 'datasets', kind: 'number' },
        { key: 'events', kind: 'number' },
        { key: 'molecules', kind: 'number' },
      ],
      icon: 'database',
      color: 'purple',
      colorMode: 'left',
    },
  ]

  const totalCols = 5

  // Realistic distribution: 6 institutions, 12 authors, 14 papers, 9 concepts, 7 datasets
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
          id: 'inst-berkeley',
          type: 'entity:institution',
          label: 'UC Berkeley BAIR',
          properties: [
            { key: 'country', value: 'USA' },
            { key: 'lab', value: 'Structured ML' },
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
          id: 'a-keller',
          type: 'entity:author',
          label: 'Dr. Lukas Keller',
          properties: [
            { key: 'focus', value: 'Equivariant ML' },
            { key: 'hIndex', value: '37' },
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
          id: 'a-chen',
          type: 'entity:author',
          label: 'Dr. Wei Chen',
          properties: [
            { key: 'focus', value: 'Benchmarking' },
            { key: 'hIndex', value: '41' },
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
            { key: 'focus', value: 'Graph Transformers' },
            { key: 'hIndex', value: '51' },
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
          id: 'a-patel',
          type: 'entity:author',
          label: 'Prof. Raj Patel',
          properties: [
            { key: 'focus', value: 'Drug Discovery' },
            { key: 'hIndex', value: '57' },
          ],
        },
        {
          id: 'a-zhou',
          type: 'entity:author',
          label: 'Dr. Mei-Ling Zhou',
          properties: [
            { key: 'focus', value: '3D Molecules' },
            { key: 'hIndex', value: '46' },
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
          id: 'p-gcn',
          type: 'entity:paper',
          label: 'Semi-Supervised GCN',
          properties: [
            { key: 'year', value: '2017' },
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
          id: 'p-gat',
          type: 'entity:paper',
          label: 'Graph Attention Networks',
          properties: [
            { key: 'year', value: '2018' },
            { key: 'venue', value: 'ICLR' },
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
          id: 'p-ogb',
          type: 'entity:paper',
          label: 'Open Graph Benchmark',
          properties: [
            { key: 'year', value: '2020' },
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
          id: 'p-gatv2',
          type: 'entity:paper',
          label: 'How Attentive are GATs?',
          properties: [
            { key: 'year', value: '2022' },
            { key: 'venue', value: 'ICLR' },
          ],
        },
        {
          id: 'p-gps',
          type: 'entity:paper',
          label: 'General Graph Transformer',
          properties: [
            { key: 'year', value: '2022' },
            { key: 'venue', value: 'NeurIPS' },
          ],
        },
        {
          id: 'p-molpretrain',
          type: 'entity:paper',
          label: '3D Molecular Pretraining',
          properties: [
            { key: 'year', value: '2023' },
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
          id: 'c-inductive',
          type: 'entity:concept',
          label: 'Inductive Sampling',
          properties: [
            { key: 'field', value: 'Scalable GNNs' },
            { key: 'scope', value: 'Unseen Nodes' },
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
          id: 'c-wl-test',
          type: 'entity:concept',
          label: 'Weisfeiler-Leman Test',
          properties: [
            { key: 'field', value: 'Graph Theory' },
            { key: 'role', value: 'Expressivity Bound' },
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
          id: 'c-molecules',
          type: 'entity:concept',
          label: 'Molecular Property Pred.',
          properties: [
            { key: 'domain', value: 'Drug Discovery' },
            { key: 'scale', value: '3D Conformers' },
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
          id: 'ds-wiki-temp',
          type: 'entity:dataset',
          label: 'Wikipedia Temporal',
          properties: [
            { key: 'events', value: '157k' },
            { key: 'task', value: 'Dynamic Link' },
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
      ],
      entityTypes,
    ),
  ]

  const edges: MindMapEdge[] = [
    // Authors -> Institutions (2-3 researchers per lab)
    relation(
      'e-holm-eth',
      'a-holm',
      'right',
      'inst-eth',
      'left',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-keller-eth',
      'a-keller',
      'right',
      'inst-eth',
      'left',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-silva-stan',
      'a-silva',
      'right',
      'inst-stanford',
      'left',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-okafor-stan',
      'a-okafor',
      'right',
      'inst-stanford',
      'left',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-chen-stan',
      'a-chen',
      'right',
      'inst-stanford',
      'left',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-taka-mit',
      'a-takahashi',
      'right',
      'inst-mit',
      'left',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-lindq-dm',
      'a-lindqvist',
      'right',
      'inst-deepmind',
      'left',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-rossi-dm',
      'a-rossi',
      'right',
      'inst-deepmind',
      'left',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-patel-mila',
      'a-patel',
      'right',
      'inst-mila',
      'left',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-zhou-mila',
      'a-zhou',
      'right',
      'inst-mila',
      'left',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-lind-berk',
      'a-lind',
      'right',
      'inst-berkeley',
      'left',
      'AFFILIATED_WITH',
    ),
    relation(
      'e-kalu-berk',
      'a-kalu',
      'right',
      'inst-berkeley',
      'left',
      'AFFILIATED_WITH',
    ),

    // Authors -> Papers (co-authorships and multi-paper authors)
    relation('e-holm-mpnn', 'a-holm', 'right', 'p-mpnn', 'left', 'AUTHORED'),
    relation('e-holm-gcn', 'a-holm', 'right', 'p-gcn', 'left', 'AUTHORED'),
    relation('e-keller-egnn', 'a-keller', 'right', 'p-egnn', 'left', 'AUTHORED'),
    relation('e-silva-gat', 'a-silva', 'right', 'p-gat', 'left', 'AUTHORED'),
    relation('e-silva-gat2', 'a-silva', 'right', 'p-gatv2', 'left', 'AUTHORED'),
    relation(
      'e-okafor-sage',
      'a-okafor',
      'right',
      'p-graphsage',
      'left',
      'AUTHORED',
    ),
    relation('e-chen-ogb', 'a-chen', 'right', 'p-ogb', 'left', 'AUTHORED'),
    relation('e-taka-gin', 'a-takahashi', 'right', 'p-gin', 'left', 'AUTHORED'),
    relation(
      'e-lindq-gformer',
      'a-lindqvist',
      'right',
      'p-graphormer',
      'left',
      'AUTHORED',
    ),
    relation(
      'e-lindq-gps',
      'a-lindqvist',
      'right',
      'p-gps',
      'left',
      'AUTHORED',
    ),
    relation('e-rossi-tgn', 'a-rossi', 'right', 'p-tgn', 'left', 'AUTHORED'),
    relation(
      'e-patel-mol',
      'a-patel',
      'right',
      'p-molpretrain',
      'left',
      'AUTHORED',
    ),
    relation(
      'e-zhou-mol',
      'a-zhou',
      'right',
      'p-molpretrain',
      'left',
      'CO_AUTHORED',
    ),
    relation(
      'e-lind-hetero',
      'a-lind',
      'right',
      'p-hetero',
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

    // Citation chains among Papers
    relation('e-gcn-mpnn', 'p-gcn', 'right', 'p-mpnn', 'left', 'CITES'),
    relation('e-gat-sage', 'p-gat', 'right', 'p-graphsage', 'left', 'CITES'),
    relation('e-gin-gat', 'p-gin', 'right', 'p-gat', 'left', 'CITES'),
    relation('e-gps-gat2', 'p-gps', 'right', 'p-gatv2', 'left', 'CITES'),
    relation(
      'e-found-mol',
      'p-foundation',
      'right',
      'p-molpretrain',
      'left',
      'CITES',
    ),

    // Papers -> Concepts (multiple papers per core concept)
    relation('e-mpnn-gnn', 'p-mpnn', 'right', 'c-gnn', 'left', 'FORMALIZES'),
    relation('e-gcn-gnn', 'p-gcn', 'right', 'c-gnn', 'left', 'POPULARIZES'),
    relation(
      'e-sage-ind',
      'p-graphsage',
      'right',
      'c-inductive',
      'left',
      'INTRODUCES',
    ),
    relation(
      'e-gat-att',
      'p-gat',
      'right',
      'c-attention',
      'left',
      'INTRODUCES',
    ),
    relation('e-gat2-att', 'p-gatv2', 'right', 'c-attention', 'left', 'EXTENDS'),
    relation('e-gin-wl', 'p-gin', 'right', 'c-wl-test', 'left', 'ANALYZES'),
    relation('e-ogb-gnn', 'p-ogb', 'right', 'c-gnn', 'left', 'BENCHMARKS'),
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
    relation('e-gps-pos', 'p-gps', 'right', 'c-positional', 'left', 'UNIFIES'),
    relation(
      'e-mol-mol',
      'p-molpretrain',
      'right',
      'c-molecules',
      'left',
      'APPLIED_TO',
    ),
    relation(
      'e-found-gnn',
      'p-foundation',
      'right',
      'c-gnn',
      'left',
      'SCALES',
    ),

    // Concepts -> Datasets (shared benchmarks across concepts)
    relation('e-gnn-ogb', 'c-gnn', 'right', 'ds-ogb', 'left', 'EVALUATED_ON'),
    relation('e-gnn-cora', 'c-gnn', 'right', 'ds-cora', 'left', 'EVALUATED_ON'),
    relation(
      'e-ind-reddit',
      'c-inductive',
      'right',
      'ds-reddit',
      'left',
      'EVALUATED_ON',
    ),
    relation(
      'e-att-cora',
      'c-attention',
      'right',
      'ds-cora',
      'left',
      'EVALUATED_ON',
    ),
    relation(
      'e-att-ogb',
      'c-attention',
      'right',
      'ds-ogb',
      'left',
      'EVALUATED_ON',
    ),
    relation('e-wl-tu', 'c-wl-test', 'right', 'ds-tu', 'left', 'EVALUATED_ON'),
    relation(
      'e-temp-wiki',
      'c-temporal',
      'right',
      'ds-wiki-temp',
      'left',
      'EVALUATED_ON',
    ),
    relation(
      'e-het-cora',
      'c-heterophily',
      'right',
      'ds-cora',
      'left',
      'CONTRASTED_ON',
    ),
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
      'e-mol-qm9',
      'c-molecules',
      'right',
      'ds-qm9',
      'left',
      'EVALUATED_ON',
    ),
    relation(
      'e-mol-zinc',
      'c-molecules',
      'right',
      'ds-zinc',
      'left',
      'EVALUATED_ON',
    ),
  ]

  return { entityTypes, nodes, edges }
}
