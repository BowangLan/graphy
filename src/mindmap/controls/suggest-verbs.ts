import type { MindMapDocument, NodeType } from '../../graph/model'
import { getEdgeVerbCounts, predictNextPatterns } from '../../graph/queries'

/** Rank exact type pairs first, then other outgoing verbs, then the whole map. */
export function suggestVerbs(document: MindMapDocument, from: NodeType, to: NodeType) {
  const patterns = predictNextPatterns(document, from, 'out')
  const verbs = new Set<string>()
  for (const { targetType, verb } of patterns) {
    if (targetType === to && verb) verbs.add(verb)
  }
  for (const { verb } of patterns) if (verb) verbs.add(verb)
  for (const { label } of getEdgeVerbCounts(document)) verbs.add(label)
  return [...verbs].slice(0, 6)
}

export function predictedVerbs(patterns: ReturnType<typeof predictNextPatterns>) {
  return [...new Set(patterns.map(({ verb }) => verb).filter(Boolean))].slice(0, 5)
}
