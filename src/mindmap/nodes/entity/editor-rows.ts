import { getAttributes, normalizeKey } from '../../../graph/attributes'
import type {
  EntityAttribute,
  EntityProperty,
  EntityTypeConfig,
} from '../../../graph/model'

type EditorRow = EntityProperty & {
  field?: EntityAttribute
  /** Index in the writable properties only. Empty schema fields have no index. */
  index?: number
}

/** Keep empty fields in schema order without creating properties just by opening the editor. */
export function getEditorRows(
  entity: EntityTypeConfig | undefined,
  data: EntityProperty[],
) {
  const properties = data.filter((p) => !p.derivedValues)
  const derived = data.filter((p) => p.derivedValues)
  const fields = getAttributes(entity)
  const used = new Set<number>()
  const rows: EditorRow[] = fields.map((field) => {
    const key = normalizeKey(field.key)
    if (field.kind === 'relationship') {
      const match = derived.find((p) => normalizeKey(p.key) === key)
      return {
        field,
        key: field.key,
        value: match?.value ?? '',
        derivedValues: match?.derivedValues ?? [],
      }
    }
    const index = properties.findIndex((p) => normalizeKey(p.key) === key)
    if (index < 0) return { field, key: field.key, value: '' }
    used.add(index)
    return { field, key: field.key, value: properties[index].value, index }
  })
  // Older graphs may supply projected values without a matching definition.
  for (const property of derived) {
    if (
      !fields.some(
        (field) => normalizeKey(field.key) === normalizeKey(property.key),
      )
    )
      rows.push(property)
  }
  const reservedKeys = rows.map((row) => normalizeKey(row.key))
  const custom = properties.flatMap((property, index) =>
    used.has(index) ? [] : [{ ...property, index }],
  )
  return { rows, custom, reservedKeys, properties }
}

export function getCardRows(
  entity: EntityTypeConfig | undefined,
  data: EntityProperty[],
): EditorRow[] {
  const { rows, custom } = getEditorRows(entity, data)
  return [...rows, ...custom.filter((p) => p.key.trim() || p.value.trim())]
}
