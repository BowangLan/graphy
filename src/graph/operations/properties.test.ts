import { describe, expect, it } from 'vitest'
import type { EntityTypeConfig, MindMapNode } from '../model'
import { createNode } from '../node-types'
import { makeTestGraph } from '../testing'
import {
  batchSetProperties,
  batchSetProperty,
  planPropertyEdits,
} from './properties'

describe('batchSetProperties', () => {
  const TASK: EntityTypeConfig = {
    colorMode: 'none',
    icon: 'person',
    color: 'blue',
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
      batchSetProperties(
        ['a', 'b'],
        [
          { key: 'status', value: 'Done' },
          { key: 'points', value: null },
        ],
      ),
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
        batchSetProperties(
          ['a', 'b'],
          [
            { key: 'status', value: 'Done' },
            { key: 'points', value: 'many' },
          ],
        ),
      ),
    ).toBe(before)
    const error = graph.fail(
      batchSetProperties(['a', 'nope'], [{ key: 'status', value: 'Done' }]),
    )
    expect(error._tag).toBe('NodeNotFound')
    expect(graph.state).toBe(before)
  })

  it('rejects a blank second key without applying the first edit', () => {
    const graph = setup()
    const before = graph.state
    graph.run(
      batchSetProperties(
        ['a'],
        [
          { key: 'status', value: 'Done' },
          { key: '  ', value: 'ignored' },
        ],
      ),
    )
    expect(graph.state).toBe(before)
  })

  it('matches declared keys consistently across repeated edits and removal', () => {
    const graph = setup()
    graph.run(
      batchSetProperties(
        ['a'],
        [
          { key: ' STATUS ', value: 'Done' },
          { key: 'status', value: 'Open' },
          { key: ' Points ', value: null },
        ],
      ),
    )
    expect(graph.node('a').data).toMatchObject({
      properties: [{ key: 'status', value: 'Open' }],
    })
  })

  it('rejects a derived key on any selected type in both preview and commit', () => {
    const person: EntityTypeConfig = {
      ...TASK,
      type: 'entity:person',
      attributes: [
        {
          kind: 'relationship',
          key: 'Status',
          target: TASK.type,
          direction: 'outgoing',
          cardinality: 'single',
        },
      ],
    }
    const graph = makeTestGraph({
      entityTypes: [TASK, person],
      nodes: [
        task('a', []) as MindMapNode,
        createNode('p', person.type, { x: 0, y: 0 }, null, [person]),
      ],
    })
    const ids = ['a', 'p']
    const before = graph.state
    const changes = [{ key: ' STATUS ', value: 'Done' }]
    expect(planPropertyEdits(before.document, ids, changes).error).toBe(
      'read-only',
    )
    graph.run(batchSetProperty(ids, ' STATUS ', 'Done'))
    expect(graph.state).toBe(before)
  })

  it('treats a sequence that restores the original values as a no-op', () => {
    const graph = setup()
    const before = graph.state
    graph.run(
      batchSetProperties(
        ['a'],
        [
          { key: 'status', value: 'Done' },
          { key: 'Status', value: 'Open' },
        ],
      ),
    )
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
      batchSetProperties(
        ['a'],
        [
          { key: 'status', value: 'Done' },
          { key: 'points', value: 'many' },
        ],
      ),
    )
    expect(graph.node('a').data).toMatchObject({
      properties: [
        { key: 'points', value: 'many' },
        { key: 'status', value: 'Done' },
      ],
    })
  })
})
