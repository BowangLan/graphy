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

test('offsets midpoint x by laneOffset when target is ahead', () => {
  expect(getRoute(output(0, 0), input(300, 100), 8)).toEqual([
    { x: 258, y: 18 },
    { x: 258, y: 118 },
  ])
  expect(getRoute(output(0, 0), input(300, 100), -12)).toEqual([
    { x: 238, y: 18 },
    { x: 238, y: 118 },
  ])
})

test('clamps ahead laneOffset inside the horizontal gap between ports', () => {
  expect(getRoute(output(0, 0), input(210, 100), 40)).toEqual([
    { x: 210, y: 18 },
    { x: 210, y: 118 },
  ])
})

test('offsets crossing y by laneOffset when routing around nodes', () => {
  expect(getRoute(output(0, 0), input(0, 56), 8)).toEqual([
    { x: 224, y: 18 },
    { x: 224, y: 54 },
    { x: -24, y: 54 },
    { x: -24, y: 74 },
  ])
})

test('routes vertical facing ports cleanly with optional laneOffset', () => {
  const bottomOut: Anchor = {
    point: { x: 100, y: 40 },
    direction: { x: 0, y: 1 },
  }
  const topIn: Anchor = {
    point: { x: 260, y: 140 },
    direction: { x: 0, y: -1 },
  }
  expect(getRoute(bottomOut, topIn)).toEqual([
    { x: 100, y: 90 },
    { x: 260, y: 90 },
  ])
  expect(getRoute(bottomOut, topIn, -8)).toEqual([
    { x: 100, y: 82 },
    { x: 260, y: 82 },
  ])
})
