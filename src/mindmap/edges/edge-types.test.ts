import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Anchor } from '../../graph/geometry'
import { EDGE_TYPES } from '../../graph/model'
import { edgeTypes } from './edge-types'

type Command = { op: string; args: number[] }

class FakePath2D {
  commands: Command[] = []
  moveTo(...args: number[]) {
    this.commands.push({ op: 'moveTo', args })
  }
  lineTo(...args: number[]) {
    this.commands.push({ op: 'lineTo', args })
  }
  bezierCurveTo(...args: number[]) {
    this.commands.push({ op: 'bezierCurveTo', args })
  }
  quadraticCurveTo(...args: number[]) {
    this.commands.push({ op: 'quadraticCurveTo', args })
  }
  arcTo(...args: number[]) {
    this.commands.push({ op: 'arcTo', args })
  }
}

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

beforeEach(() => {
  vi.stubGlobal('Path2D', FakePath2D)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('every edge type has a spec with getPath and getMidpoint', () => {
  for (const type of EDGE_TYPES) {
    const spec = edgeTypes[type]
    const path = spec.getPath(output(0, 0), input(300, 100)) as unknown as FakePath2D
    expect(path.commands.length).toBeGreaterThan(1)
    const mid = spec.getMidpoint(output(0, 0), input(300, 100))
    expect(Number.isFinite(mid.x)).toBe(true)
    expect(Number.isFinite(mid.y)).toBe(true)
  }
})

test('organic uses pure bezier curves even when routing behind a node', () => {
  const path = edgeTypes.organic.getPath(
    output(300, 0),
    input(0, 100),
  ) as unknown as FakePath2D
  expect(path.commands.map((c) => c.op)).toEqual([
    'moveTo',
    'bezierCurveTo',
    'bezierCurveTo',
  ])
  expect(edgeTypes.organic.getMidpoint(output(300, 0), input(0, 100))).toEqual({
    x: 250,
    y: 68,
  })
})

test('arc uses a quadratic bezier bowing off the chord', () => {
  const from = output(0, 0)
  const to = input(400, 0)
  const path = edgeTypes.arc.getPath(from, to) as unknown as FakePath2D
  expect(path.commands.map((c) => c.op)).toEqual(['moveTo', 'quadraticCurveTo'])
  const mid = edgeTypes.arc.getMidpoint(from, to)
  expect(mid.x).toBe(300)
  expect(mid.y).toBeLessThan(18)
})

test('smooth-step uses rounded orthogonal corners even when ahead', () => {
  const path = edgeTypes['smooth-step'].getPath(
    output(0, 0),
    input(300, 100),
  ) as unknown as FakePath2D
  expect(path.commands.map((c) => c.op)).toEqual([
    'moveTo',
    'arcTo',
    'arcTo',
    'lineTo',
  ])
})
