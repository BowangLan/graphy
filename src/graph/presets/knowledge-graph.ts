import type {
  EntityTypeConfig,
  MindMapDocument,
  MindMapEdge,
  MindMapNode,
} from '../model'
import { entityNode, relation } from './builders'

export function createKnowledgeGraphDocument(): MindMapDocument {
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
