import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { MindMapNode, Selection } from '../../graph/model'
import { testEdge, testNode } from '../../graph/testing'
import { drawEdges, type Scene } from './draw-edges'

class FakePath2D {
  points: number[][] = []
  moveTo = (...args: number[]) => void this.points.push(args)
  lineTo = this.moveTo
  bezierCurveTo = this.moveTo
  quadraticCurveTo = this.moveTo
  arcTo = this.moveTo
}

type PathStroke = {
  points: number[][]
  style: unknown; width: number; dash: number[]; alpha: number }

/** Records how each edge path is stroked. Arrowheads and frames pass no path. */
function createContext(labels: string[] = []) {
  const strokes: PathStroke[] = []
  let dash: number[] = []
  const saved: object[] = []
  const ctx = {
    canvas: {},
    strokeStyle: '' as unknown,
    lineWidth: 1,
    globalAlpha: 1,
    save() {
      const { strokeStyle, lineWidth, globalAlpha } = ctx
      saved.push({ strokeStyle, lineWidth, globalAlpha, dash })
    },
    restore() {
      const { dash: savedDash, ...rest } = saved.pop() as { dash: number[] }
      Object.assign(ctx, rest)
      dash = savedDash
    },
    setLineDash(next: number[]) {
      dash = next
    },
    stroke(path?: FakePath2D) {
      if (!path) return
      strokes.push({
        points: path.points,
        style: ctx.strokeStyle,
        width: ctx.lineWidth,
        dash,
        alpha: ctx.globalAlpha,
      })
    },
    createLinearGradient: () => {
      const stops: string[] = []
      return { stops, addColorStop: (_: number, c: string) => stops.push(c) }
    },
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    fill() {},
    strokeRect() {},
    fillRect() {},
    measureText: (text: string) => ({ width: text.length * 6 }),
    fillText: (text: string) => labels.push(text),
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, strokes }
}

const colored = (id: string, x: number, y: number): MindMapNode => {
  const node = testNode(id, x, y)
  return {
    ...node,
    appearance: { ...node.appearance, colorMode: 'left', color: 'blue' },
  } as MindMapNode
}

const nodes = [
  colored('a', 0, 0),
  colored('b', 600, 0),
  colored('c', 0, 60),
  colored('d', 600, 60),
]
const edges = [testEdge('a', 'b'), testEdge('c', 'd')]

function draw(scene: Partial<Scene>, labels?: string[]) {
  const { ctx, strokes } = createContext(labels)
  drawEdges(ctx, {
    map: { nodes, edges },
    selection: null,
    hovered: null,
    connection: null,
    newEdgeType: 'curve',
    flowOffset: 0,
    heightOf: () => 40,
    ...scene,
  } as Scene)
  return strokes
}

beforeEach(() => {
  vi.stubGlobal('Path2D', FakePath2D)
  vi.stubGlobal('getComputedStyle', () => ({
    fontFamily: 'sans-serif',
    getPropertyValue: (name: string) =>
      name.startsWith('--color-node-') ? 'node-color' : '',
  }))
})
afterEach(() => vi.unstubAllGlobals())

const aperture = { center: { x: 400, y: 50 }, halfSize: 150 }
const solid = { style: 'node-color', width: 2, dash: [], alpha: 1 }

/** Where each edge runs, whatever order the edges were drawn in. */
const positions = (strokes: PathStroke[]) =>
  [...new Set(strokes.map(({ points }) => JSON.stringify(points)))].sort()

test('edges stay put whatever is hovered, selected or under the aperture', () => {
  // Every node has two edges, so lanes matter.
  const map = {
    nodes,
    edges: [
      testEdge('a', 'b'),
      testEdge('c', 'b'),
      testEdge('a', 'd'),
      testEdge('c', 'd'),
    ],
  }
  const rest = positions(draw({ map }))
  expect(rest).toHaveLength(4)
  const small = { center: { x: 590, y: 10 }, halfSize: 10 }
  const scenes: Partial<Scene>[] = [
    { hovered: { kind: 'node', id: 'a' } },
    { hovered: { kind: 'edge', id: 'c-b' } },
    { selection: { kind: 'edge', id: 'a-d' } as Selection },
    { aperture },
    { aperture: small },
    { aperture: small, hovered: { kind: 'node', id: 'a' } },
  ]
  for (const scene of scenes) {
    expect(positions(draw({ map, ...scene }))).toEqual(rest)
  }
})

test('the aperture lifts every edge of the nodes it touches', () => {
  const map = {
    nodes: [...nodes, colored('e', 0, 1000), colored('f', 600, 1000)],
    edges: [testEdge('a', 'b'), testEdge('a', 'd'), testEdge('e', 'f')],
  }
  // Inside a, away from its ports, so no edge crosses the box.
  const inA = { center: { x: 20, y: 10 }, halfSize: 5 }
  const lifted = draw({ map, aperture: inA }).filter(
    ({ style }) => style === 'node-color',
  )
  const rest = draw({ map })
  expect(lifted.map(({ points }) => points)).toEqual([
    rest[0].points,
    rest[1].points,
  ])
})

test('hovering changes nothing while the aperture is open', () => {
  const small = { center: { x: 300, y: 20 }, halfSize: 5 }
  expect(draw({ aperture: small, hovered: { kind: 'node', id: 'c' } })).toEqual(
    draw({ aperture: small }),
  )
})

test('the aperture draws lifted, hovered and selected edges the same', () => {
  const selection = { kind: 'edge', id: edges[0].id } as Selection
  expect(draw({ aperture })).toMatchObject([solid, solid])
  expect(draw({ aperture, hovered: { kind: 'node', id: 'a' } })).toMatchObject([
    solid,
    solid,
  ])
  expect(draw({ aperture, selection })).toMatchObject([solid, solid])
})

test('hovered edges still flow when the aperture is closed', () => {
  const strokes = draw({ hovered: { kind: 'node', id: 'a' } })
  expect(strokes).toHaveLength(3)
  expect(strokes[2]).toMatchObject({ style: 'node-color', dash: [6, 8] })
})


test.each([
  ['all', 0.45],
  ['quiet', 0.5],
] as const)('background labels in %s mode respect zoom and dimming', (curtainMode, threshold) => {
  const map = { nodes, edges: [{ ...edges[0], label: 'owns' }] }
  const labels: string[] = []
  const scene = { map, curtainMode, edgeLabelMode: 'always' } as const
  draw({ ...scene, zoom: threshold - 0.01 }, labels)
  draw({ ...scene, zoom: threshold, dimmedNodeIds: new Set(['a', 'b']) }, labels)
  expect(labels).toEqual([])
  draw({ ...scene, zoom: threshold }, labels)
  expect(labels).toEqual(['owns'])
})
