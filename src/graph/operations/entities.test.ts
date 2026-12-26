import { describe, expect, it } from 'vitest'
import {
  createEntityNodeType,
  isEntityNodeType,
  type EntityTypeConfig,
  type MindMapNode,
} from '../model'
import { createNode, getNodeSpec } from '../node-types'
import { GRAPH_PRESETS } from '../presets'
import { makeTestGraph, testEdge, testNode } from '../testing'
import { setEdgeLabel } from './edges'
import {
  addEntityType,
  batchSetProperties,
  loadDocument,
  removeEntityType,
  setNodeType,
  updateEntityType,
} from './entities'
import { addChild, addNodeAt, addSibling } from './growth'
import { selectNodes } from './selection'

const PERSON: EntityTypeConfig = {
  type: 'entity:person',
  label: 'Person',
  icon: 'person',
  color: 'blue',
  colorMode: 'left',
}

const COMPANY: EntityTypeConfig = {
  type: 'entity:company',
  label: 'Company',
  icon: 'work',
  color: 'purple',
  colorMode: 'all',
}

describe('entity types', () => {
  it('createEntityNodeType normalizes labels into entity:* identifiers', () => {
    expect(createEntityNodeType('API Gateway')).toBe('entity:api-gateway')
    expect(createEntityNodeType('  ')).toBe('entity:entity')
    expect(isEntityNodeType('entity:person')).toBe(true)
    expect(isEntityNodeType('text')).toBe(false)
  })

  it('addEntityType adds a new type and rejects duplicates', () => {
    const graph = makeTestGraph()
    graph.run(addEntityType(PERSON))
    expect(graph.state.document.entityTypes).toEqual([PERSON])

    const error = graph.fail(addEntityType(PERSON))
    expect(error._tag).toBe('EntityTypeExists')
  })

  it('updateEntityType updates config and syncs icon and color on matching nodes', () => {
    const entityTypes = [PERSON, COMPANY]
    const p1 = createNode('p1', 'entity:person', { x: 0, y: 0 }, null, entityTypes)
    const c1 = createNode('c1', 'entity:company', { x: 300, y: 0 }, null, entityTypes)
    const graph = makeTestGraph({ entityTypes, nodes: [p1, c1] })

    graph.run(
      updateEntityType('entity:person', {
        label: 'Engineer',
        icon: 'code',
        color: 'teal',
        colorMode: 'all',
      }),
    )

    expect(graph.state.document.entityTypes?.[0]).toEqual({
      type: 'entity:person',
      label: 'Engineer',
      icon: 'code',
      color: 'teal',
      colorMode: 'all',
    })
    expect(graph.node('p1').appearance).toEqual({
      icon: 'code',
      color: 'teal',
      colorMode: 'all',
    })
    // Unrelated entity type is untouched.
    expect(graph.node('c1').appearance).toEqual({
      icon: 'work',
      color: 'purple',
      colorMode: 'all',
    })
  })

  it('removeEntityType removes the type and converts its nodes to text', () => {
    const entityTypes = [PERSON]
    const p1 = {
      ...createNode('p1', 'entity:person', { x: 0, y: 0 }, null, entityTypes),
      data: { label: 'Ada Lovelace', properties: [{ key: 'role', value: 'Pioneer' }] },
    }
    const graph = makeTestGraph({ entityTypes, nodes: [p1] })

    graph.run(removeEntityType('entity:person'))

    expect(graph.state.document.entityTypes).toEqual([])
    const converted = graph.node('p1')
    expect(converted.type).toBe('text')
    expect(converted.data).toEqual({ text: 'Ada Lovelace' })
    expect(converted.appearance.icon).toBe('text')
  })

  it('setNodeType converts nodes and applies the target entity type appearance', () => {
    const entityTypes = [PERSON, COMPANY]
    const graph = makeTestGraph({
      entityTypes,
      nodes: [testNode('n1'), testNode('n2', 200, 0)],
    })

    graph.run(selectNodes(['n1', 'n2']), setNodeType('n1', 'entity:person'))
    for (const id of ['n1', 'n2']) {
      const node = graph.node(id)
      expect(node.type).toBe('entity:person')
      expect(node.data).toEqual({ label: id, properties: [] })
      expect(node.appearance).toEqual({
        icon: 'person',
        color: 'blue',
        colorMode: 'left',
      })
    }

    // Switching to another entity type keeps properties and adopts new icon/color.
    graph.run(setNodeType('n1', 'entity:company'))
    expect(graph.node('n1').type).toBe('entity:company')
    expect(graph.node('n1').appearance).toEqual({
      icon: 'work',
      color: 'purple',
      colorMode: 'all',
    })
  })

  it('growth operations create entity nodes with configured icon and color', () => {
    const entityTypes = [PERSON, COMPANY]
    const graph = makeTestGraph({ entityTypes })

    graph.run(addNodeAt({ x: 0, y: 0 }, 'entity:person'))
    expect(graph.node('new-1').type).toBe('entity:person')
    expect(graph.node('new-1').appearance).toEqual({
      icon: 'person',
      color: 'blue',
      colorMode: 'left',
    })

    // Child inherits parent entity type by default or takes an explicit type.
    graph.run(addChild('new-1', 'entity:company'))
    expect(graph.node('new-2').type).toBe('entity:company')
    expect(graph.node('new-2').appearance.color).toBe('purple')

    // Sibling inherits the node's own type by default.
    graph.run(addSibling('new-2'))
    expect(graph.node('new-4').type).toBe('entity:company')
  })

  it('setEdgeLabel sets and clears relationship labels', () => {
    const graph = makeTestGraph({
      nodes: [testNode('a'), testNode('b', 300, 0)],
      edges: [testEdge('a', 'b')],
    })

    graph.run(setEdgeLabel('a-b', 'DEPENDS_ON'))
    expect(graph.state.document.edges[0].label).toBe('DEPENDS_ON')

    graph.run(setEdgeLabel('a-b', '   '))
    expect(graph.state.document.edges[0].label).toBeUndefined()

    const error = graph.fail(setEdgeLabel('missing', 'OWNS'))
    expect(error._tag).toBe('EdgeNotFound')
  })

  it('loadDocument replaces the graph state', () => {
    const graph = makeTestGraph({ nodes: [testNode('a')] })
    const presetDoc = GRAPH_PRESETS[0].createDocument()

    graph.run(loadDocument(presetDoc))
    expect(graph.state.document).toEqual(presetDoc)
    expect(graph.state.selection).toEqual({
      kind: 'nodes',
      ids: [presetDoc.nodes[0].id],
    })
  })
})

describe('graph presets', () => {
  it('every preset produces a valid graph document with matching entity types and ports', () => {
    expect(GRAPH_PRESETS.length).toBeGreaterThanOrEqual(3)

    for (const preset of GRAPH_PRESETS) {
      const doc = preset.createDocument()
      const entityTypeIds = new Set(doc.entityTypes?.map((e) => e.type) ?? [])
      const nodeById = new Map(doc.nodes.map((node) => [node.id, node]))

      expect(doc.nodes.length).toBeGreaterThan(0)
      expect(nodeById.size).toBe(doc.nodes.length)

      for (const node of doc.nodes) {
        if (isEntityNodeType(node.type)) {
          expect(entityTypeIds.has(node.type)).toBe(true)
        }
      }

      const edgeIds = new Set(doc.edges.map((edge) => edge.id))
      expect(edgeIds.size).toBe(doc.edges.length)

      for (const edge of doc.edges) {
        const fromNode = nodeById.get(edge.from.nodeId)
        const toNode = nodeById.get(edge.to.nodeId)
        expect(fromNode).toBeDefined()
        expect(toNode).toBeDefined()
        const fromPorts = getNodeSpec(fromNode!.type).ports.map((p) => p.id)
        const toPorts = getNodeSpec(toNode!.type).ports.map((p) => p.id)
        expect(fromPorts).toContain(edge.from.portId)
        expect(toPorts).toContain(edge.to.portId)
      }
    }
  })

  it('every data preset has 3-10 entity types and realistic 5-15 varied node counts per type', () => {
    const dataPresets = GRAPH_PRESETS.filter((preset) => preset.id !== 'blank')
    expect(dataPresets.length).toBeGreaterThanOrEqual(3)

    for (const preset of dataPresets) {
      const doc = preset.createDocument()
      const entityTypes = doc.entityTypes ?? []
      expect(entityTypes.length).toBeGreaterThanOrEqual(3)
      expect(entityTypes.length).toBeLessThanOrEqual(10)

      const counts = entityTypes.map(
        (entityType) =>
          doc.nodes.filter((n) => n.type === entityType.type).length,
      )
      for (const count of counts) {
        expect(count).toBeGreaterThanOrEqual(5)
        expect(count).toBeLessThanOrEqual(15)
      }
      expect(new Set(counts).size).toBeGreaterThan(1)
    }
  })
})

describe('batchSetProperties', () => {
  const TASK: EntityTypeConfig = {
    ...PERSON,
    type: 'entity:task',
    label: 'Task',
    attributes: [
      { key: 'status', kind: 'singleChoice', options: ['Open', 'Done'] },
      { key: 'points', kind: 'number' },
    ],
  }
  const task = (id: string, properties: { key: string; value: string }[]) => ({
    ...createNode(id, 'entity:task', { x: 0, y: 0 }, null, [TASK]),
    data: { label: id, properties },
  })
  const setup = () =>
    makeTestGraph({
      entityTypes: [TASK],
      nodes: [
        task('a', [
          { key: 'status', value: 'Open' },
          { key: 'points', value: '1' },
        ]),
        task('b', [{ key: 'points', value: '2' }]),
        task('c', []),
      ] as MindMapNode[],
    })

  it('sets and removes several properties across nodes at once', () => {
    const graph = setup()
    graph.run(
      batchSetProperties(['a', 'b'], [
        { key: 'status', value: 'Done' },
        { key: 'points', value: null },
      ]),
    )
    const done = [{ key: 'status', value: 'Done' }]
    expect(graph.node('a').data).toMatchObject({ properties: done })
    expect(graph.node('b').data).toMatchObject({ properties: done })
    expect(graph.node('c').data).toMatchObject({ properties: [] })
  })

  it('changes nothing if any change is invalid, or a node is missing', () => {
    const graph = setup()
    const before = graph.state
    expect(
      graph.run(
        batchSetProperties(['a', 'b'], [
          { key: 'status', value: 'Done' },
          { key: 'points', value: 'many' },
        ]),
      ),
    ).toBe(before)
    const error = graph.fail(
      batchSetProperties(['a', 'nope'], [{ key: 'status', value: 'Done' }]),
    )
    expect(error._tag).toBe('NodeNotFound')
    expect(graph.state).toBe(before)
  })

  it('keeps the state when there is nothing to change', () => {
    const graph = setup()
    const before = graph.state
    graph.run(
      batchSetProperties([], [{ key: 'status', value: 'Done' }]),
      batchSetProperties(['a'], []),
      batchSetProperties(['a'], [{ key: 'status', value: 'Open' }]),
      batchSetProperties(['c'], [{ key: 'points', value: null }]),
    )
    expect(graph.state).toBe(before)
  })

  it('is not blocked by an invalid value the node already has', () => {
    const graph = makeTestGraph({
      entityTypes: [TASK],
      nodes: [task('a', [{ key: 'points', value: 'many' }])] as MindMapNode[],
    })
    graph.run(
      batchSetProperties(['a'], [
        { key: 'status', value: 'Done' },
        { key: 'points', value: 'many' },
      ]),
    )
    expect(graph.node('a').data).toMatchObject({
      properties: [
        { key: 'points', value: 'many' },
        { key: 'status', value: 'Done' },
      ],
    })
  })
})
