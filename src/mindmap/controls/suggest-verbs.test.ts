import { expect, test } from 'vitest'
import { createNode } from '../../graph/node-types'
import { testEdge, testNode } from '../../graph/testing'
import { suggestVerbs } from './suggest-verbs'

test('suggestions prioritize the target type, then outgoing verbs, then unique map-wide verbs', () => {
  const nodes = [testNode('a'), testNode('b'), createNode('c', 'entity:person', { x: 0, y: 0 })]
  const edges = [
    { ...testEdge('a', 'b'), label: 'ALSO' },
    { ...testEdge('a', 'c'), label: 'TARGET' },
    { ...testEdge('b', 'a'), label: 'TARGET' },
    ...['A', 'B', 'C', 'D', 'E'].map(label => ({ ...testEdge('c', 'a'), id: label, label })),
  ]
  expect(suggestVerbs({ nodes, edges }, 'text', 'entity:person')).toEqual([
    'TARGET', 'ALSO', 'A', 'B', 'C', 'D',
  ])
})
