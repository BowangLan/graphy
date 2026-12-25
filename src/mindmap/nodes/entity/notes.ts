import type { EntityProperty, MindMapNode } from '../../../graph/model'
import { getNodeDisplayLabel } from '../../../graph/queries'

export type MentionSegment =
  | { kind: 'text'; text: string }
  | { kind: 'mention'; label: string; targetId: string | null }

const MENTION_PATTERN = /\[\[([^\]]+)\]\]/g

/**
 * Splits a note line into plain text and `[[Entity Name]]` mention segments,
 * resolving each mention against existing node labels (exact then case-insensitive).
 */
export function parseNoteMentions(
  line: string,
  nodes: readonly MindMapNode[],
): MentionSegment[] {
  const exactByLabel = new Map<string, string>()
  const lowerByLabel = new Map<string, string>()
  for (const node of nodes) {
    const label = getNodeDisplayLabel(node).trim()
    if (!label) continue
    if (!exactByLabel.has(label)) exactByLabel.set(label, node.id)
    const lower = label.toLowerCase()
    if (!lowerByLabel.has(lower)) lowerByLabel.set(lower, node.id)
  }

  const segments: MentionSegment[] = []
  let lastIndex = 0
  MENTION_PATTERN.lastIndex = 0
  let match = MENTION_PATTERN.exec(line)

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', text: line.slice(lastIndex, match.index) })
    }
    const rawLabel = match[1].trim()
    const targetId =
      exactByLabel.get(rawLabel) ??
      lowerByLabel.get(rawLabel.toLowerCase()) ??
      null
    segments.push({ kind: 'mention', label: rawLabel, targetId })
    lastIndex = match.index + match[0].length
    match = MENTION_PATTERN.exec(line)
  }

  if (lastIndex < line.length) {
    segments.push({ kind: 'text', text: line.slice(lastIndex) })
  }

  return segments
}

/** Formats a property key/value pair as a Gravity Lens query (`key="value"`). */
export function formatGravityFilterQuery(key: string, value: string): string {
  const safeKey = key.trim()
  const safeValue = value.trim().replaceAll('"', "'")
  return `${safeKey}="${safeValue}"`
}

/** Reads a property value from an entity property array (exact then case-insensitive). */
export function findPropertyValue(
  properties: readonly EntityProperty[],
  key: string,
): string | undefined {
  const exact = properties.find((prop) => prop.key === key)
  if (exact) return exact.value
  const lower = key.toLowerCase()
  return properties.find((prop) => prop.key.toLowerCase() === lower)?.value
}
