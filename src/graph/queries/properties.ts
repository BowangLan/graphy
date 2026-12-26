import { isDerivedKey } from '../derived-attributes'
import {
  isEntityNode,
  type EntityNodeType,
  type EntityProperty,
  type MindMapDocument,
  type MindMapNode,
} from '../model'

const MULTIPLIERS: Record<string, number> = {
  k: 1e3,
  m: 1e6,
  b: 1e9,
  t: 1e12,
}

const NUMERIC_PATTERN =
  /^\s*([$€£¥]?)\s*([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|[+-]?\.\d+)\s*(?:ms|([kKmMbBtT])?(?:\s*(?:%|\+|s|\/s|h|d|rpm))?)\s*$/

/**
 * Parses numeric values from entity property strings, supporting currencies
 * (`$240,000`), commas (`2,400`), scale suffixes (`4.2M`, `232k`, `85k/s`),
 * latencies (`12ms`), percentages (`99.95%`), and plain numbers (`2024`).
 */
export function parsePropertyNumber(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const match = NUMERIC_PATTERN.exec(trimmed)
  if (!match) return null

  const numericPart = match[2].replaceAll(',', '')
  const base = Number(numericPart)
  if (!Number.isFinite(base)) return null

  const suffix = match[3]?.toLowerCase()
  const multiplier = suffix ? (MULTIPLIERS[suffix] ?? 1) : 1
  const result = base * multiplier
  return Number.isFinite(result) ? result : null
}

/** Formats an aggregated numeric value using the unit/currency cues of a sample raw string. */
export function formatAggValue(value: number, sampleRaw?: string): string {
  const trimmed = sampleRaw?.trim() ?? ''
  const isWhole = Math.abs(value - Math.round(value)) < 1e-6
  const formatLocale = (n: number, maxDecimals = 2) =>
    n.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: isWhole ? 0 : maxDecimals,
    })

  const currencyMatch = /^([$€£¥])/.exec(trimmed)
  if (currencyMatch) {
    const symbol = currencyMatch[1]
    const sign = value < 0 ? '-' : ''
    return `${sign}${symbol}${formatLocale(Math.abs(value))}`
  }

  if (trimmed.endsWith('%')) {
    return `${formatLocale(value)}%`
  }

  if (trimmed.endsWith('ms')) {
    return `${formatLocale(value)}ms`
  }

  if (trimmed.endsWith('/s')) {
    return `${formatLocale(value)}/s`
  }

  return formatLocale(value)
}

/** Returns the value of an entity node's property by key (exact first, then case-insensitive). */
export function getEntityProperty(
  node: MindMapNode,
  key: string,
): string | undefined {
  return findEntityProperty(node, key)?.value
}

export function findEntityProperty(
  node: MindMapNode,
  key: string,
): EntityProperty | undefined {
  if (!isEntityNode(node)) return undefined
  const exact = node.data.properties.find((prop) => prop.key === key)
  if (exact) return exact
  const lower = key.toLowerCase()
  return node.data.properties.find((prop) => prop.key.toLowerCase() === lower)
}

/** Returns a human-readable label for any node (entity label or text content). */
export function getNodeDisplayLabel(node: MindMapNode): string {
  return isEntityNode(node) ? node.data.label : node.data.text
}

export type PropertyStat = {
  key: string
  count: number
  total: number
  coverage: number
  isNumeric: boolean
  isCurrency: boolean
  sampleValues: string[]
  distinctValues: string[]
}

/** Computes per-key coverage, type inference, and value distributions for an entity type. */
export function getTypePropertyStats(
  doc: MindMapDocument,
  entityType: EntityNodeType,
): PropertyStat[] {
  const nodes = doc.nodes.filter(
    (node) => isEntityNode(node) && node.type === entityType,
  )
  const total = nodes.length
  if (total === 0) return []

  const accumulators = new Map<
    string,
    {
      count: number
      numericCount: number
      currencyCount: number
      distinct: Set<string>
    }
  >()

  for (const node of nodes) {
    if (!isEntityNode(node)) continue
    const seenOnNode = new Set<string>()
    for (const { key, value } of node.data.properties) {
      const trimmedKey = key.trim()
      const trimmedValue = value.trim()
      if (!trimmedKey || !trimmedValue || seenOnNode.has(trimmedKey)) continue
      seenOnNode.add(trimmedKey)

      let acc = accumulators.get(trimmedKey)
      if (!acc) {
        acc = {
          count: 0,
          numericCount: 0,
          currencyCount: 0,
          distinct: new Set<string>(),
        }
        accumulators.set(trimmedKey, acc)
      }
      acc.count += 1
      acc.distinct.add(trimmedValue)
      if (parsePropertyNumber(trimmedValue) !== null) {
        acc.numericCount += 1
        if (/^[$€£¥]/.test(trimmedValue)) {
          acc.currencyCount += 1
        }
      }
    }
  }

  return [...accumulators.entries()]
    .map(([key, acc]) => {
      const distinctValues = [...acc.distinct]
      const isNumeric = acc.count > 0 && acc.numericCount === acc.count
      const isCurrency = isNumeric && acc.currencyCount === acc.count
      return {
        key,
        count: acc.count,
        total,
        coverage: acc.count / total,
        isNumeric,
        isCurrency,
        sampleValues: distinctValues.slice(0, 5),
        distinctValues,
      }
    })
    .sort((a, b) => {
      if (b.coverage !== a.coverage) return b.coverage - a.coverage
      if (b.count !== a.count) return b.count - a.count
      return a.key.localeCompare(b.key)
    })
}

/** Suggestions for manual entry must never seed a derived key. */
export function getEditablePropertyStats(
  doc: MindMapDocument,
  type: EntityNodeType,
) {
  return getTypePropertyStats(doc, type).filter(
    (stat) => !isDerivedKey(doc, type, stat.key),
  )
}
