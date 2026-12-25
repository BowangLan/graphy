import { expect, test } from 'vitest'
import type { Selection } from '../../graph/model'
import { testEdge } from '../../graph/testing'
import { createHighlightTest, type Hovered } from './highlight'

const edges = [testEdge('a', 'b'), testEdge('b', 'c'), testEdge('c', 'd')]
const selectedA: Selection = { kind: 'nodes', ids: ['a'] }

test.each<[string, Selection, Hovered, string[]]>([
  ['nothing', null, null, []],
  ['a hovered node', null, { kind: 'node', id: 'b' }, ['a-b', 'b-c']],
  ['a hovered edge', null, { kind: 'edge', id: 'b-c' }, ['b-c']],
  ['both', selectedA, { kind: 'edge', id: 'c-d' }, ['a-b', 'c-d']],
])('highlights the edges of %s', (_, selection, hovered, expected) => {
  const isHighlighted = createHighlightTest(selection, hovered)
  expect(edges.filter(isHighlighted).map(({ id }) => id)).toEqual(expected)
})

test('highlights forcedEdgeIds and activeNodeIds passed in extra', () => {
  const isHighlighted = createHighlightTest(null, null, {
    forcedEdgeIds: new Set(['c-d']),
    activeNodeIds: new Set(['a']),
  })
  expect(edges.filter(isHighlighted).map(({ id }) => id)).toEqual([
    'a-b',
    'c-d',
  ])
})
