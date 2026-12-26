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
