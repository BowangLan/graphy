import { Effect } from 'effect'
import { changeDerivedAttribute } from '../derived-attributes'
import {
  isEntityNode,
  isEntityNodeType,
  type EntityNodeType,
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
import { createGraphState, getSelectedNodeIds, type GraphState } from '../state'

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
    return {
      ...node,
      type: targetType,
      appearance: {
        colorMode: config?.colorMode ?? 'left',
        color: config?.color ?? node.appearance.color,
        icon: config?.icon ?? getNodeSpec(targetType).icon,
      },
      data: { label, properties },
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
      .map(
        (entry) =>
          entry.derivedAttributes?.reduce(
            (config, rule) =>
              rule.target === type
                ? { ...config, ...changeDerivedAttribute(config, rule.key) }
                : config,
            entry,
          ) ?? entry,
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

/** Replaces the entire document (for loading presets or saved graphs). */
export const loadDocument =
  (document: MindMapDocument): Operation =>
  () =>
    Effect.succeed(createGraphState(document))
