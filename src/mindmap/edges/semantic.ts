/** Semantic edge categories rendered with monochrome weight, dash, and arrowhead cues. */
export type SemanticEdgeCategory = 'write' | 'read' | 'config' | 'default'

export type ArrowheadStyle = 'filled' | 'open'

export type SemanticEdgeStyle = {
  category: SemanticEdgeCategory
  width: number
  dash: readonly number[]
  arrow: ArrowheadStyle
}

const WRITE_VERBS = new Set([
  'WRITES',
  'UPDATES',
  'SPONSORS',
  'APPROVES',
  'REVIEWS',
  'OWNS',
  'BLOCKS',
])

const READ_VERBS = new Set([
  'READS',
  'QUERIES',
  'CITES',
  'EVALUATED_ON',
  'AUTHORED',
  'CO_AUTHORED',
  'WORKS_AT',
  'HQ_IN',
])

const CONFIG_VERBS = new Set(['CONTRASTED_ON', 'CONFIGURES', 'MONITORS'])

const SEMANTIC_STYLES: Record<SemanticEdgeCategory, SemanticEdgeStyle> = {
  write: {
    category: 'write',
    width: 1.75,
    dash: [],
    arrow: 'filled',
  },
  read: {
    category: 'read',
    width: 1.25,
    dash: [5, 3],
    arrow: 'open',
  },
  config: {
    category: 'config',
    width: 1.25,
    dash: [2, 3],
    arrow: 'open',
  },
  default: {
    category: 'default',
    width: 1.5,
    dash: [],
    arrow: 'filled',
  },
}

/** Normalizes a relationship verb for semantic classification. */
export function normalizeEdgeVerb(label: string | undefined): string {
  if (!label) return ''
  return label
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_')
}

/** Classifies a relationship verb into a semantic monochrome category. */
export function classifyEdgeVerb(
  label: string | undefined,
): SemanticEdgeCategory {
  const verb = normalizeEdgeVerb(label)
  if (!verb) return 'default'
  if (WRITE_VERBS.has(verb)) return 'write'
  if (READ_VERBS.has(verb)) return 'read'
  if (CONFIG_VERBS.has(verb)) return 'config'
  return 'default'
}

/** Returns monochrome stroke width, dash pattern, and arrowhead style for a verb. */
export function getSemanticEdgeStyle(
  label: string | undefined,
): SemanticEdgeStyle {
  return SEMANTIC_STYLES[classifyEdgeVerb(label)]
}
