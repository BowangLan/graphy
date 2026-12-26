import { describe, expect, it } from 'vitest'
import type { EntityNode, EntityNodeType, EntityProperty } from '../model'
import { createNode } from '../node-types'
import { getConnectedComponent } from '../queries'
import { makeTestGraph, testEdge, testNode } from '../testing'
import {
  addParent,
  alignNodes,
  deleteEdge,
  deleteNodes,
  disconnectNodes,
  distributeNodes,
  duplicateNodes,
  select,
  setNodeType,
} from './index'

function makeEntity(
  id: string,
  type: EntityNodeType,
  x: number,
  y: number,
  label: string,
  properties: EntityProperty[] = [],
  notes?: string,
): EntityNode {
  const base = createNode(id, type, { x, y }) as EntityNode
  return {
    ...base,
    data: notes !== undefined ? { label, properties, notes } : { label, properties },
  }
}

describe('node and edge context operations', () => {
  it('adds a parent node connected to the target input port', () => {
    const child = testNode('child', 400, 200)
    const graph = makeTestGraph({ nodes: [child] })

    const next = graph.run(addParent('child'))
    expect(next.document.nodes).toHaveLength(2)
    const parent = next.document.nodes.find((n) => n.id !== 'child')!
    expect(parent.x).toBeLessThan(child.x)
    expect(next.document.edges).toHaveLength(1)
    expect(next.document.edges[0].from.nodeId).toBe(parent.id)
    expect(next.document.edges[0].to.nodeId).toBe('child')
  })

  it('duplicates a single node preserving notes and stripping derived properties', () => {
    const entity = makeEntity(
      'e1',
      'entity:person',
      100,
      100,
      'Ada',
      [
        { key: 'Role', value: 'Lead' },
        { key: 'Company', value: 'Acme', derivedValues: ['Acme'] },
      ],
      'Key contact',
    )
    const graph = makeTestGraph({ nodes: [entity] })

    const next = graph.run(duplicateNodes(['e1']))
    expect(next.document.nodes).toHaveLength(2)
    const clone = next.document.nodes[1]
    expect(clone.id).not.toBe('e1')
    expect(clone.type).toBe('entity:person')
    if (clone.type === 'entity:person') {
      expect(clone.data.label).toBe('Ada')
      expect(clone.data.notes).toBe('Key contact')
      expect(clone.data.properties).toEqual([{ key: 'Role', value: 'Lead' }])
    }
    expect(next.selection).toEqual({ kind: 'nodes', ids: [clone.id] })
  })

  it('duplicates multiple nodes and preserves internal edges between them', () => {
    const a = testNode('a', 0, 0)
    const b = testNode('b', 300, 0)
    const c = testNode('c', 600, 0)
    const graph = makeTestGraph({
      nodes: [a, b, c],
      edges: [{ ...testEdge('a', 'b'), label: 'CALLS' }, testEdge('b', 'c')],
    })

    const next = graph.run(duplicateNodes(['a', 'b'], { x: 40, y: 50 }))
    expect(next.document.nodes).toHaveLength(5)
    // Only the internal a->b edge is duplicated (not b->c).
    expect(next.document.edges).toHaveLength(3)
    const clonedEdge = next.document.edges[2]
    expect(clonedEdge.label).toBe('CALLS')
    expect(clonedEdge.from.nodeId).not.toBe('a')
    expect(clonedEdge.to.nodeId).not.toBe('b')
  })

  it('preserves notes when converting between entity types', () => {
    const entity = makeEntity(
      'e1',
      'entity:person',
      0,
      0,
      'Ada',
      [{ key: 'Role', value: 'Engineer' }],
      'Important context',
    )
    const graph = makeTestGraph({ nodes: [entity] })

    const next = graph.run(setNodeType('e1', 'entity:company'))
    const updated = next.document.nodes[0]
    expect(updated.type).toBe('entity:company')
    if (updated.type === 'entity:company') {
      expect(updated.data.notes).toBe('Important context')
      expect(updated.data.properties).toEqual([
        { key: 'Role', value: 'Engineer' },
      ])
    }
  })

  it('deletes an edge by id and clears edge selection', () => {
    const a = testNode('a', 0, 0)
    const b = testNode('b', 300, 0)
    const edge = testEdge('a', 'b')
    const graph = makeTestGraph({ nodes: [a, b], edges: [edge] })

    const next = graph.run(
      select({ kind: 'edge', id: edge.id }),
      deleteEdge(edge.id),
    )
    expect(next.document.edges).toHaveLength(0)
    expect(next.selection).toBeNull()
  })

  it('disconnects all edges touching specified nodes while keeping unrelated edges', () => {
    const a = testNode('a', 0, 0)
    const b = testNode('b', 300, 0)
    const c = testNode('c', 600, 0)
    const graph = makeTestGraph({
      nodes: [a, b, c],
      edges: [testEdge('a', 'b'), testEdge('b', 'c')],
    })

    const next = graph.run(disconnectNodes(['a']))
    expect(next.document.edges.map((e) => e.id)).toEqual(['b-c'])
    expect(next.document.nodes).toHaveLength(3)
  })

  it('deletes specific nodes and falls back to parent when deleting the sole selected node', () => {
    const a = testNode('a', 0, 0)
    const b = testNode('b', 300, 0)
    const graph = makeTestGraph({
      nodes: [a, b],
      edges: [testEdge('a', 'b')],
    })

    const next = graph.run(
      select({ kind: 'nodes', ids: ['b'] }),
      deleteNodes(['b']),
    )
    expect(next.document.nodes.map((n) => n.id)).toEqual(['a'])
    expect(next.document.edges).toHaveLength(0)
    expect(next.selection).toEqual({ kind: 'nodes', ids: ['a'] })
  })

  it('aligns and distributes nodes cleanly', () => {
    const a = testNode('a', 100, 50)
    const b = testNode('b', 240, 200)
    const c = testNode('c', 700, 350)
    const graph = makeTestGraph({ nodes: [a, b, c] })

    const alignedLeft = graph.run(alignNodes(['a', 'b', 'c'], 'left'))
    expect(alignedLeft.document.nodes.map((n) => n.x)).toEqual([100, 100, 100])

    const alignedTop = graph.run(alignNodes(['a', 'b', 'c'], 'top'))
    expect(alignedTop.document.nodes.map((n) => n.y)).toEqual([50, 50, 50])

    const graph2 = makeTestGraph({ nodes: [a, b, c] })
    const distributed = graph2.run(
      distributeNodes(['a', 'b', 'c'], 'horizontal'),
    )
    expect(distributed.document.nodes.map((n) => n.x)).toEqual([100, 400, 700])
  })

  it('finds the full undirected connected component', () => {
    const a = testNode('a', 0, 0)
    const b = testNode('b', 200, 0)
    const c = testNode('c', 400, 0)
    const isolated = testNode('d', 800, 0)
    const graph = makeTestGraph({
      nodes: [a, b, c, isolated],
      edges: [testEdge('a', 'b'), testEdge('c', 'b')],
    })

    const result = getConnectedComponent(graph.state.document, 'a')
    expect([...result.nodeIds].sort()).toEqual(['a', 'b', 'c'])
  })
})
