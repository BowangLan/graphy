import { Effect } from 'effect'
import { findAttribute, normalizeKey, valueError } from '../attributes'
import { isEntityNode, type EntityNode, type MindMapDocument } from '../model'
import { NodeNotFound, type Operation } from '../operation'

/** A new property value, or null to remove the property. */
export type PropertyChange = { key: string; value: string | null }

type PropertyEditPlan =
  | { error: null; updates: ReadonlyMap<string, EntityNode> }
  | { error: 'blank-key' | 'read-only' | 'invalid-value' | NodeNotFound }

/**
 * Editors, drop previews and writes all check the same selection. Keep tentative
 * changes private until every node accepts every change, in order.
 */
export function planPropertyEdits(
  document: MindMapDocument,
  ids: readonly string[],
  changes: readonly PropertyChange[],
): PropertyEditPlan {
  const pending = new Set(ids)
  const updates = new Map<string, EntityNode>()
  for (const node of document.nodes) {
    if (!pending.size) break
    if (!pending.delete(node.id) || !isEntityNode(node)) continue
    let properties = node.data.properties
    for (const change of changes) {
      const key = change.key.trim()
      if (!key) return { error: 'blank-key' }
      const field = findAttribute(document, node.type, key)
      if (field?.kind === 'relationship') return { error: 'read-only' }
      const matches = (name: string) =>
        field ? normalizeKey(name) === normalizeKey(key) : name === key
      const index = properties.findIndex((p) => matches(p.key))
      const { value } = change
      if (value === null) {
        if (index >= 0) properties = properties.filter((p) => !matches(p.key))
        continue
      }
      // Old values can predate the current schema. Validate only new writes.
      if (properties[index]?.value === value) continue
      if (valueError(field, value)) return { error: 'invalid-value' }
      properties =
        index < 0
          ? [...properties, { key: field?.key ?? key, value }]
          : properties.map((p, i) => (i === index ? { ...p, value } : p))
    }
    const original = node.data.properties
    if (properties === original) continue
    if (
      properties.length !== original.length ||
      properties.some(
        (p, i) => p.key !== original[i].key || p.value !== original[i].value,
      )
    ) {
      updates.set(node.id, { ...node, data: { ...node.data, properties } })
    }
  }
  for (const id of pending) return { error: new NodeNotFound({ id }) }
  return { error: null, updates }
}

export const batchSetProperties = (
  ids: readonly string[],
  changes: readonly PropertyChange[],
): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const plan = planPropertyEdits(state.document, ids, changes)
    if (plan.error instanceof NodeNotFound) return yield* plan.error
    if (plan.error !== null || !plan.updates.size) return state
    const nodes = state.document.nodes.map(
      (node) => plan.updates.get(node.id) ?? node,
    )
    return { ...state, document: { ...state.document, nodes } }
  })

export const batchSetProperty = (
  ids: readonly string[],
  key: string,
  value: string,
) => batchSetProperties(ids, [{ key, value }])

export const setEntityProperty = (id: string, key: string, value: string) =>
  batchSetProperty([id], key, value)

export const removeEntityProperty = (id: string, key: string) =>
  batchSetProperties([id], [{ key, value: null }])
