import {
  isEntityNode,
  type DerivedAttribute,
  type EntityNode,
  type EntityTypeConfig,
  type MindMapDocument,
  type NodeType,
} from './model'

export function isDerivedKey(
  doc: MindMapDocument,
  type: NodeType,
  key: string,
) {
  const normalized = key.trim().toLowerCase()
  return (
    doc.entityTypes
      ?.find((entry) => entry.type === type)
      ?.derivedAttributes?.some(
        (rule) => rule.key.toLowerCase() === normalized,
      ) ?? false
  )
}

/** Keep type-level presentation settings attached to a renamed field. */
export function changeDerivedAttribute(
  entity: EntityTypeConfig,
  previous: string | undefined,
  next?: DerivedAttribute,
): Partial<EntityTypeConfig> {
  const rules = entity.derivedAttributes ?? []
  const derivedAttributes = previous
    ? rules.flatMap((rule) =>
        rule.key !== previous ? [rule] : next ? [next] : [],
      )
    : [...rules, ...(next ? [next] : [])]
  const result: Partial<EntityTypeConfig> = { derivedAttributes }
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

type Connection = {
  node: EntityNode
  label?: string
  direction: DerivedAttribute['direction']
}

function resolveProperties(
  node: EntityNode,
  definitions: readonly DerivedAttribute[],
  links: readonly Connection[],
) {
  const properties = [...node.data.properties]
  for (const rule of definitions) {
    // Preserve manual data brought in by a type conversion.
    if (
      properties.some(
        (p) => p.key.trim().toLowerCase() === rule.key.toLowerCase(),
      )
    )
      continue
    const derivedValues: string[] = []
    for (const link of links) {
      if (
        link.direction !== rule.direction ||
        link.node.type !== rule.target ||
        (rule.relationship && rule.relationship !== link.label?.trim())
      )
        continue
      const name = link.node.data.label.trim()
      if (!name) continue
      derivedValues.push(name)
      if (rule.cardinality === 'single') break
    }
    properties.push({
      key: rule.key,
      value: derivedValues.join(', '),
      derivedValues,
    })
  }
  return properties
}

/** One projector per map. Reuse data and node identities across drag frames. */
export function createDerivedProjection() {
  let previous: MindMapDocument | undefined
  let projected: MindMapDocument | undefined
  let cache = new Map<string, { source: EntityNode; result: EntityNode }>()
  let connections = new Map<string, Connection[]>()

  return (doc: MindMapDocument): MindMapDocument => {
    if (doc === previous && projected) return projected
    const rules = new Map(
      doc.entityTypes
        ?.filter((t) => t.derivedAttributes?.length)
        .map((t) => [t.type, t.derivedAttributes!]),
    )
    if (!rules.size) {
      previous = projected = undefined
      cache.clear()
      connections.clear()
      return doc
    }

    // Positions and appearance never affect a relationship lookup.
    const rebuild =
      doc.edges !== previous?.edges ||
      doc.entityTypes !== previous.entityTypes ||
      doc.nodes.length !== previous.nodes.length ||
      doc.nodes.some((node, i) => {
        const old = previous!.nodes[i]
        return (
          node.id !== old.id ||
          node.type !== old.type ||
          (isEntityNode(node) &&
            isEntityNode(old) &&
            node.data.label !== old.data.label)
        )
      })
    if (rebuild) {
      connections = new Map()
      const nodes = new Map(doc.nodes.map((node) => [node.id, node]))
      const add = (id: string, connection: Connection) => {
        const list = connections.get(id) ?? []
        list.push(connection)
        connections.set(id, list)
      }
      for (const { from, to, label } of doc.edges) {
        const a = nodes.get(from.nodeId)
        const b = nodes.get(to.nodeId)
        if (!a || !b || !isEntityNode(a) || !isEntityNode(b)) continue
        if (rules.has(a.type))
          add(a.id, { node: b, label, direction: 'outgoing' })
        if (rules.has(b.type))
          add(b.id, { node: a, label, direction: 'incoming' })
      }
      cache = new Map()
    }
    const nodes = doc.nodes.map((node) => {
      if (!isEntityNode(node)) return node
      const definitions = rules.get(node.type)
      if (!definitions) return node
      const old = cache.get(node.id)
      if (old?.source === node) return old.result
      let data = old?.result.data
      if (!data || old?.source.data !== node.data) {
        const properties = resolveProperties(
          node,
          definitions,
          connections.get(node.id) ?? [],
        )
        data = { ...node.data, properties }
      }
      const result = { ...node, data }
      cache.set(node.id, { source: node, result })
      return result
    })
    previous = doc
    projected = { ...doc, nodes }
    return projected
  }
}
