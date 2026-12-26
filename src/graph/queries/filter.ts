import { findAttribute, parseChoices } from '../attributes'
import { isEntityNode, type MindMapDocument } from '../model'
import { getEntityTypeConfig } from '../node-types'
import {
  findEntityProperty,
  getNodeDisplayLabel,
  parsePropertyNumber,
} from './properties'
import { computeDegrees } from './topology'

export type ComparisonOp = '=' | '!=' | '>' | '>=' | '<' | '<='

export type QueryToken =
  | { kind: 'text'; value: string }
  | { kind: 'type'; value: string }
  | { kind: 'rel'; value: string }
  | { kind: 'prop'; key: string; op: ComparisonOp; value: string }
  | {
      kind: 'degree'
      dir: 'in' | 'out' | 'any'
      op: ComparisonOp
      value: number
    }

function tokenizeRaw(raw: string): string[] {
  const tokens: string[] = []
  let current = ''
  let quote: '"' | "'" | null = null

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]
    if (quote) {
      if (ch === quote) {
        quote = null
      } else {
        current += ch
      }
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current)
        current = ''
      }
      continue
    }
    current += ch
  }

  if (current.length > 0) tokens.push(current)
  return tokens
}

function unquote(value: string): string {
  const trimmed = value.trim()
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

const DEGREE_PATTERN = /^(in|out|deg|degree)(!=|>=|<=|=|>|<)(\d+)$/i
const PROP_PATTERN = /^([a-zA-Z_][a-zA-Z0-9_.-]*)(!=|>=|<=|=|>|<)(.+)$/

/** Parses a Graphy canvas query string into structured tokens. */
export function parseQuery(raw: string): QueryToken[] {
  const parts = tokenizeRaw(raw)
  const tokens: QueryToken[] = []

  for (const part of parts) {
    const lower = part.toLowerCase()
    if (lower.startsWith('type:') && part.length > 5) {
      tokens.push({ kind: 'type', value: unquote(part.slice(5)) })
      continue
    }
    if (lower.startsWith('rel:') && part.length > 4) {
      tokens.push({ kind: 'rel', value: unquote(part.slice(4)) })
      continue
    }

    const degMatch = DEGREE_PATTERN.exec(part)
    if (degMatch) {
      const prefix = degMatch[1].toLowerCase()
      const dir =
        prefix === 'in' ? 'in' : prefix === 'out' ? 'out' : ('any' as const)
      tokens.push({
        kind: 'degree',
        dir,
        op: degMatch[2] as ComparisonOp,
        value: Number(degMatch[3]),
      })
      continue
    }

    const propMatch = PROP_PATTERN.exec(part)
    if (propMatch) {
      tokens.push({
        kind: 'prop',
        key: propMatch[1],
        op: propMatch[2] as ComparisonOp,
        value: unquote(propMatch[3]),
      })
      continue
    }

    tokens.push({ kind: 'text', value: unquote(part) })
  }

  return tokens
}

function compareNumbers(a: number, op: ComparisonOp, b: number): boolean {
  switch (op) {
    case '=':
      return Math.abs(a - b) < 1e-9
    case '!=':
      return Math.abs(a - b) >= 1e-9
    case '>':
      return a > b
    case '>=':
      return a >= b
    case '<':
      return a < b
    case '<=':
      return a <= b
  }
}

function compareStrings(a: string, op: ComparisonOp, b: string): boolean {
  const al = a.trim().toLowerCase()
  const bl = b.trim().toLowerCase()
  switch (op) {
    case '=':
      return al === bl
    case '!=':
      return al !== bl
    case '>':
      return al > bl
    case '>=':
      return al >= bl
    case '<':
      return al < bl
    case '<=':
      return al <= bl
  }
}

/** Evaluates a structured query string against all nodes in `doc`. */
export function evaluateQuery(
  doc: MindMapDocument,
  raw: string,
): { matchedIds: Set<string>; tokens: QueryToken[] } {
  const tokens = parseQuery(raw)
  const matchedIds = new Set<string>()
  if (tokens.length === 0) {
    return { matchedIds, tokens }
  }

  const degrees = computeDegrees(doc)
  const incidentVerbs = new Map<string, string[]>()
  for (const edge of doc.edges) {
    const label = edge.label?.trim().toLowerCase()
    if (!label) continue
    for (const id of [edge.from.nodeId, edge.to.nodeId]) {
      let list = incidentVerbs.get(id)
      if (!list) {
        list = []
        incidentVerbs.set(id, list)
      }
      list.push(label)
    }
  }

  for (const node of doc.nodes) {
    const config = getEntityTypeConfig(doc.entityTypes, node.type)
    const typeLabel =
      config?.label ?? (node.type === 'text' ? 'Text' : node.type)
    const slug = node.type.startsWith('entity:')
      ? node.type.slice('entity:'.length)
      : node.type

    const matchesAll = tokens.every((token) => {
      switch (token.kind) {
        case 'type': {
          const target = token.value.trim().toLowerCase()
          return (
            typeLabel.toLowerCase() === target ||
            slug.toLowerCase() === target ||
            node.type.toLowerCase() === target ||
            typeLabel.toLowerCase().includes(target)
          )
        }

        case 'rel': {
          const target = token.value.trim().toLowerCase()
          const verbs = incidentVerbs.get(node.id) ?? []
          return verbs.some((verb) => verb === target || verb.includes(target))
        }

        case 'degree': {
          const deg = degrees.get(node.id) ?? { in: 0, out: 0, total: 0 }
          const actual =
            token.dir === 'in'
              ? deg.in
              : token.dir === 'out'
                ? deg.out
                : deg.total
          return compareNumbers(actual, token.op, token.value)
        }

        case 'prop': {
          const property = findEntityProperty(node, token.key)
          if (!property || property.derivedValues?.length === 0) return false
          const rawVal = property.value
          const field = findAttribute(doc, node.type, token.key)
          const members =
            field?.kind === 'multipleChoice'
              ? parseChoices(rawVal)
              : property.derivedValues
          if (members && (token.op === '=' || token.op === '!=')) {
            const matches =
              compareStrings(rawVal, '=', token.value) ||
              members.some((value) => compareStrings(value, '=', token.value))
            return token.op === '=' ? matches : !matches
          }
          if (field && field.kind !== 'number')
            return compareStrings(rawVal, token.op, token.value)
          const numActual = parsePropertyNumber(rawVal)
          const numTarget = parsePropertyNumber(token.value)
          if (numActual !== null && numTarget !== null) {
            return compareNumbers(numActual, token.op, numTarget)
          }
          return compareStrings(rawVal, token.op, token.value)
        }

        case 'text': {
          const needle = token.value.trim().toLowerCase()
          if (!needle) return true
          if (getNodeDisplayLabel(node).toLowerCase().includes(needle)) {
            return true
          }
          if (typeLabel.toLowerCase().includes(needle)) return true
          if (isEntityNode(node)) {
            if (node.data.notes?.toLowerCase().includes(needle)) return true
            for (const prop of node.data.properties) {
              if (
                prop.key.toLowerCase().includes(needle) ||
                prop.value.toLowerCase().includes(needle)
              ) {
                return true
              }
            }
          }
          return false
        }
      }
    })

    if (matchesAll) {
      matchedIds.add(node.id)
    }
  }

  return { matchedIds, tokens }
}
