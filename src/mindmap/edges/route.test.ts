import { expect, test } from 'vitest'
import type { Anchor } from '../../graph/geometry'
import { getRoute } from './route'

const node = (x: number, y: number) => ({ x, y, width: 200, height: 36 })
const output = (x: number, y: number): Anchor => ({
  point: { x: x + 200, y: y + 18 },
  direction: { x: 1, y: 0 },
  rect: node(x, y),
})
const input = (x: number, y: number): Anchor => ({
  point: { x, y: y + 18 },
  direction: { x: -1, y: 0 },
  rect: node(x, y),
})

test('goes straight across to a node ahead', () => {
  expect(getRoute(output(0, 0), input(300, 100))).toEqual([
    { x: 250, y: 18 },
    { x: 250, y: 118 },
  ])
})

test.each([
  ['below', 56, 46],
  ['above', -56, -10],
])('leaves right and enters left for a node %s', (_, y, crossing) => {
  expect(getRoute(output(0, 0), input(0, y))).toEqual([
    { x: 224, y: 18 },
    { x: 224, y: crossing },
    { x: -24, y: crossing },
    { x: -24, y: y + 18 },
  ])
})

test('goes under both nodes when one is behind on the same row', () => {
  const [, crossing] = getRoute(output(300, 0), input(0, 4))
  expect(crossing.y).toBe(50)
})

test('stays near the first node when the other is far away', () => {
  const [, crossing] = getRoute(output(0, 0), input(0, 1000))
  expect(crossing.y).toBe(46)
})
