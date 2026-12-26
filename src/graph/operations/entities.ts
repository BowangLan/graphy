import { Effect } from 'effect'
import {
  attributeError,
  changeAttribute,
  findAttribute,
  getAttributes,
  normalizeKey,
  valueError,
} from '../attributes'
import {
  isEntityNode,
  isEntityNodeType,
  type EntityNodeType,
  type EntityAttribute,
  type EntityTypeConfig,
  type MindMapDocument,
  type MindMapNode,
  type NodeType,
} from '../model'
import { getEntityTypeConfig, getNodeSpec } from '../node-types'
import {
  EntityTypeExists,
  EntityTypeNotFound,
  findNode,
  updateNodes,
  type NodeNotFound,
  type Operation,
} from '../operation'
import { getEntityProperty } from '../queries/properties'
import { createGraphState, getSelectedNodeIds, type GraphState } from '../state'
import { batchSetProperty, removeEntityProperty } from './nodes'

function getAffectedIds({ selection }: GraphState, id: string) {
  const selected = getSelectedNodeIds(selection)
  return new Set(selected.includes(id) ? selected : [id])
}

/** Converts a node's data when changing between built-in and entity types. */
function convertNode(
  node: MindMapNode,
  targetType: NodeType,
  entityTypes: readonly EntityTypeConfig[] | undefined,
): MindMapNode {
  if (node.type === targetType) return node

  const label = isEntityNode(node) ? node.data.label : node.data.text

  if (isEntityNodeType(targetType)) {
    const config = getEntityTypeConfig(entityTypes, targetType)
    const properties = isEntityNode(node) ? node.data.properties : []
    const notes = isEntityNode(node) ? node.data.notes : undefined
    return {
      ...node,
      type: targetType,
      appearance: {
        colorMode: config?.colorMode ?? 'left',
        color: config?.color ?? node.appearance.color,
        icon: config?.icon ?? getNodeSpec(targetType).icon,
      },
      data: notes !== undefined ? { label, properties, notes } : { label, properties },
    }
  }

  return {
    ...node,
    type: targetType,
    appearance: {
      ...node.appearance,
      icon: getNodeSpec(targetType).icon,
    },
    data: { text: label },
  }
}

/** Adds a new dynamic entity type to the document schema. */
export const addEntityType = (
  config: EntityTypeConfig,
): Operation<EntityTypeExists> =>
  Effect.fnUntraced(function* (state) {
    const existing = state.document.entityTypes ?? []
    if (existing.some((entry) => entry.type === config.type)) {
      return yield* new EntityTypeExists({ type: config.type })
    }
    return {
      ...state,
      document: {
        ...state.document,
        entityTypes: [...existing, config],
      },
    }
  })

/**
 * Updates an entity type's configuration and syncs its icon, color, and color
 * mode to every node of that type.
 */
export const updateEntityType = (
  type: EntityNodeType,
  change: Partial<Omit<EntityTypeConfig, 'type'>>,
): Operation<EntityTypeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const existing = state.document.entityTypes ?? []
    if (!existing.some((entry) => entry.type === type)) {
      return yield* new EntityTypeNotFound({ type })
    }
    const entityTypes = existing.map((entry) =>
      entry.type === type ? { ...entry, ...change } : entry,
    )
    const appearanceChange = {
      ...(change.icon !== undefined ? { icon: change.icon } : {}),
      ...(change.color !== undefined ? { color: change.color } : {}),
      ...(change.colorMode !== undefined
        ? { colorMode: change.colorMode }
        : {}),
    }
    const hasAppearanceChange = Object.keys(appearanceChange).length > 0
    const nodes = hasAppearanceChange
      ? state.document.nodes.map((node) =>
          node.type === type
            ? {
                ...node,
                appearance: { ...node.appearance, ...appearanceChange },
              }
            : node,
        )
      : state.document.nodes

    return {
      ...state,
      document: {
        ...state.document,
        entityTypes,
        nodes,
      },
    }
  })

/**
 * Removes an entity type from the schema and converts any nodes of that type
 * back to plain text nodes, preserving their labels.
 */
export const removeEntityType = (
  type: EntityNodeType,
): Operation<EntityTypeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const existing = state.document.entityTypes ?? []
    if (!existing.some((entry) => entry.type === type)) {
      return yield* new EntityTypeNotFound({ type })
    }
    const entityTypes = existing
      .filter((entry) => entry.type !== type)
      .map((entry) =>
        getAttributes(entry).reduce(
          (config, rule) =>
            rule.kind === 'relationship' && rule.target === type
              ? { ...config, ...changeAttribute(config, rule.key) }
              : config,
          entry,
        ),
      )
    const nodes = state.document.nodes.map((node) =>
      node.type === type ? convertNode(node, 'text', entityTypes) : node,
    )
    return {
      ...state,
      document: {
        ...state.document,
        entityTypes,
        nodes,
      },
    }
  })

/**
 * Changes the node's type (and the rest of the selection if it's part of one),
 * applying the target entity type's configured icon and color.
 */
export const setNodeType = (
  id: string,
  type: NodeType,
): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    yield* findNode(state.document, id)
    return updateNodes(state, getAffectedIds(state, id), (node) =>
      convertNode(node, type, state.document.entityTypes),
    )
  })

/** A new property value, or null to remove the property. */
export type PropertyChange = { key: string; value: string | null }

/**
 * Applies several property changes to several entity nodes in one atomic step.
 * If any change is invalid for any node, nothing changes. Values a node already
 * has are skipped, so an old invalid one doesn't block the other changes.
 */
export const batchSetProperties = (
  ids: readonly string[],
  changes: readonly PropertyChange[],
): Operation<NodeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const nodes: MindMapNode[] = []
    for (const id of new Set(ids)) {
      nodes.push(yield* findNode(state.document, id))
    }
    let next = state
    for (const { key, value } of changes) {
      const changing = nodes.filter(
        (node) => getEntityProperty(node, key) !== (value ?? undefined),
      )
      for (const node of changing) {
        const field = findAttribute(state.document, node.type, key)
        if (
          field?.kind === 'relationship' ||
          (value !== null && valueError(field, value))
        ) {
          return state
        }
      }
      if (value !== null) {
        const changingIds = changing.map(({ id }) => id)
        next = yield* batchSetProperty(changingIds, key, value)(next)
      } else {
        for (const { id } of changing) {
          next = yield* removeEntityProperty(id, key)(next)
        }
      }
    }
    return next
  })

/** Replaces the entire document (for loading presets or saved graphs). */
export const loadDocument =
  (document: MindMapDocument): Operation =>
  () =>
    Effect.succeed(createGraphState(document))

/** Renaming a manual field moves its values. Removing its definition keeps them as free-form data. */
export const editAttribute = (
  type: EntityNodeType,
  previous: string | undefined,
  next?: EntityAttribute,
): Operation<EntityTypeNotFound> =>
  Effect.fnUntraced(function* (state) {
    const entity = getEntityTypeConfig(state.document.entityTypes, type)
    if (!entity) return yield* new EntityTypeNotFound({ type })
    const existing = getAttributes(entity).find(
      (field) => field.key === previous,
    )
    if (previous && !existing) return state
    if (next && attributeError(state.document, entity, previous, next))
      return state
    if (
      existing &&
      next &&
      (existing.kind === 'relationship') !== (next.kind === 'relationship')
    )
      return state
    const updated = yield* updateEntityType(
      type,
      changeAttribute(entity, previous, next),
    )(state)
    if (!next || next.kind === 'relationship') return updated
    const sourceKey = normalizeKey(previous ?? next.key)
    const nodes = updated.document.nodes.map((node) => {
      if (node.type !== type || !isEntityNode(node)) return node
      if (
        !node.data.properties.some(
          (p) => normalizeKey(p.key) === sourceKey && p.key !== next.key,
        )
      )
        return node
      const properties = node.data.properties.map((p) =>
        normalizeKey(p.key) === sourceKey ? { ...p, key: next.key } : p,
      )
      return { ...node, data: { ...node.data, properties } }
    })
    return { ...updated, document: { ...updated.document, nodes } }
  })
