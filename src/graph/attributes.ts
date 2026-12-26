import {
  isEntityNode,
  type EntityAttribute,
  type EntityTypeConfig,
  type MindMapDocument,
  type NodeType,
} from './model'
import { parsePropertyNumber } from './property-number'

export function getAttributes(
  entity?: EntityTypeConfig,
): readonly EntityAttribute[] {
  return (
    entity?.attributes ??
    entity?.derivedAttributes?.map((rule) => ({
      ...rule,
      kind: 'relationship' as const,
    })) ??
    []
  )
}

export const normalizeKey = (key: string) => key.trim().toLowerCase()

export function findAttribute(
  doc: MindMapDocument,
  type: NodeType,
  key: string,
) {
  const entity = doc.entityTypes?.find((t) => t.type === type)
  return getAttributes(entity).find(
    (field) => normalizeKey(field.key) === normalizeKey(key),
  )
}

/** Keep type-level presentation settings attached to a renamed field. */
export function changeAttribute(
  entity: EntityTypeConfig,
  previous: string | undefined,
  next?: EntityAttribute,
): Partial<EntityTypeConfig> {
  const rules = getAttributes(entity)
  const attributes = previous
    ? rules.flatMap((rule) =>
        rule.key !== previous ? [rule] : next ? [next] : [],
      )
    : [...rules, ...(next ? [next] : [])]
  const result: Partial<EntityTypeConfig> = {
    attributes,
    derivedAttributes: undefined,
  }
  if (!previous || previous === next?.key) return result
  if (entity.defaultGroupBy === previous)
    result.defaultGroupBy = next?.key ?? null
  if (entity.collapsedAttributes?.includes(previous)) {
    result.collapsedAttributes = entity.collapsedAttributes.flatMap((key) =>
      key !== previous ? [key] : next ? [next.key] : [],
    )
  }
  if (entity.collapsedAttributeViews?.[previous]) {
    const { [previous]: view, ...rest } = entity.collapsedAttributeViews
    result.collapsedAttributeViews = next ? { ...rest, [next.key]: view } : rest
  }
  return result
}

// CSV quoting keeps choices containing commas or quotes unambiguous in string properties.
export function formatChoices(values: readonly string[]) {
  return values
    .map((value) =>
      /[",]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value,
    )
    .join(', ')
}

export function parseChoices(value: string): string[] {
  if (!value.trim()) return []
  const result: string[] = []
  let current = ''
  let quoted = false
  for (let i = 0; i < value.length; i++) {
    const char = value[i]
    if (char === '"') {
      if (quoted && value[i + 1] === '"') {
        current += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && char === ',') {
      result.push(current.trim())
      current = ''
    } else current += char
  }
  return quoted ? [value] : [...result, current.trim()]
}

/** Blank values are always allowed during editing. Hygiene checks presence separately. */
export function valueError(
  field: EntityAttribute | undefined,
  value: string,
): string | undefined {
  if (!field || !value.trim()) return
  switch (field.kind) {
    case 'number':
      if (parsePropertyNumber(value) === null) return 'Enter a number.'
      break
    case 'date': {
      const date = new Date(value)
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
      )
        return 'Enter a valid date.'
      break
    }
    case 'boolean':
      if (value !== 'true' && value !== 'false') return 'Choose True or False.'
      break
    case 'singleChoice':
      if (!field.options.includes(value)) return 'Choose a listed option.'
      break
    case 'multipleChoice': {
      const values = parseChoices(value)
      if (
        new Set(values).size !== values.length ||
        values.some((v) => !field.options.includes(v))
      )
        return 'Choose only listed options.'
    }
  }
}

export function attributeError(
  doc: MindMapDocument,
  entity: EntityTypeConfig,
  previous: string | undefined,
  field: EntityAttribute,
) {
  const key = normalizeKey(field.key)
  if (!key || field.key !== field.key.trim() || key.startsWith('__'))
    return 'Enter a name that does not start with __.'
  if (
    getAttributes(entity).some(
      (f) => f.key !== previous && normalizeKey(f.key) === key,
    )
  )
    return 'This name is already in use.'
  if (
    field.kind === 'relationship' &&
    !doc.entityTypes?.some((t) => t.type === field.target)
  )
    return 'Select a connected type.'
  if ('options' in field) {
    if (
      !field.options.length ||
      field.options.some((v) => !v.trim() || v !== v.trim() || /[\r\n]/.test(v))
    )
      return 'Enter at least one option, one per line.'
    if (new Set(field.options.map(normalizeKey)).size !== field.options.length)
      return 'Each option must be unique.'
  }
  for (const node of doc.nodes) {
    if (node.type !== entity.type || !isEntityNode(node)) continue
    const matches = node.data.properties.filter(
      (p) => !p.derivedValues && normalizeKey(p.key) === key,
    )
    if (
      matches.length > 1 ||
      (matches.length &&
        (field.kind === 'relationship' ||
          (previous && normalizeKey(previous) !== key)))
    )
      return 'A node already has a property with this name.'
  }
}
