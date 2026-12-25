import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { MindMapNode } from '../../graph/model'
import { testEdge, testNode } from '../../graph/testing'
import {
  AUTO_CURTAIN_EDGE_THRESHOLD,
  resolveCurtainMode,
  useExploreStore,
} from '../state/explore'
import { buildTimelineArc, resolveEdgeAnchors } from './anchors'
import {
  computeLaneOffsets,
  edgeIntersectsAperture,
  getApertureLabelPoint,
  resolveLabelCollisions,
} from './layout-helpers'
import { classifyEdgeVerb, getSemanticEdgeStyle } from './semantic'

class FakePath2D {
  commands: { op: string; args: number[] }[] = []
  moveTo(...args: number[]) {
    this.commands.push({ op: 'moveTo', args })
  }
  quadraticCurveTo(...args: number[]) {
    this.commands.push({ op: 'quadraticCurveTo', args })
  }
}

describe('semantic monochrome edge styles', () => {
  test.each([
    'WRITES',
    'UPDATES',
    'SPONSORS',
    'APPROVES',
    'REVIEWS',
    'OWNS',
    'BLOCKS',
    'writes',
  ])('classifies %s as solid write edge with filled arrowhead', (verb) => {
    expect(classifyEdgeVerb(verb)).toBe('write')
    expect(getSemanticEdgeStyle(verb)).toEqual({
      category: 'write',
      width: 1.75,
      dash: [],
      arrow: 'filled',
    })
  })

  test.each([
    'READS',
    'QUERIES',
    'CITES',
    'EVALUATED_ON',
    'AUTHORED',
    'CO_AUTHORED',
    'CO-AUTHORED',
    'WORKS_AT',
    'HQ_IN',
  ])('classifies %s as dashed read edge with open arrowhead', (verb) => {
    expect(classifyEdgeVerb(verb)).toBe('read')
    expect(getSemanticEdgeStyle(verb)).toEqual({
      category: 'read',
      width: 1.25,
      dash: [5, 3],
      arrow: 'open',
    })
  })

  test.each(['CONTRASTED_ON', 'CONFIGURES', 'MONITORS'])(
    'classifies %s as dotted config edge',
    (verb) => {
      expect(classifyEdgeVerb(verb)).toBe('config')
      expect(getSemanticEdgeStyle(verb)).toEqual({
        category: 'config',
        width: 1.25,
        dash: [2, 3],
        arrow: 'open',
      })
    },
  )

  test('falls back to neutral default style for unknown or missing labels', () => {
    expect(classifyEdgeVerb(undefined)).toBe('default')
    expect(classifyEdgeVerb('DEPENDS_ON')).toBe('default')
    expect(getSemanticEdgeStyle(undefined)).toEqual({
      category: 'default',
      width: 1.5,
      dash: [],
      arrow: 'filled',
    })
  })
})

describe('corridor lane spreading & label repulsion', () => {
  test('assigns symmetric ±8px lane offsets to converging edges', () => {
    const nodes = new Map<string, MindMapNode>([
      ['a', testNode('a', 0, 0)],
      ['b', testNode('b', 0, 100)],
      ['c', testNode('c', 0, 200)],
      ['hub', testNode('hub', 300, 100)],
    ])
    const edges = [
      testEdge('a', 'hub'),
      testEdge('b', 'hub'),
      testEdge('c', 'hub'),
    ]
    const offsets = computeLaneOffsets(edges, nodes)
    expect(offsets.get('a-hub')).toBe(-8)
    expect(offsets.get('b-hub')).toBe(0)
    expect(offsets.get('c-hub')).toBe(8)
  })

  test('resolves 1D vertical label overlaps while preserving distant columns', () => {
    const resolved = resolveLabelCollisions([
      { id: '1', x: 200, y: 100, width: 60, height: 16 },
      { id: '2', x: 205, y: 100, width: 60, height: 16 },
      { id: '3', x: 200, y: 102, width: 60, height: 16 },
      { id: 'far', x: 600, y: 100, width: 60, height: 16 },
    ])
    const leftColumn = resolved
      .filter((l) => l.id !== 'far')
      .sort((a, b) => a.y - b.y)
    for (let i = 1; i < leftColumn.length; i++) {
      expect(leftColumn[i].y - leftColumn[i - 1].y).toBeGreaterThanOrEqual(
        16 + 3 - 0.01,
      )
    }
    const far = resolved.find((l) => l.id === 'far')!
    expect(far.y).toBe(100)
  })
})

describe('X-Ray aperture & custom anchors', () => {
  beforeEach(() => {
    vi.stubGlobal('Path2D', FakePath2D)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('detects edges intersecting the aperture square without false diagonal hits', () => {
    const aperture = { center: { x: 100, y: 100 }, halfSize: 40 }
    // Passes directly through aperture
    expect(
      edgeIntersectsAperture(
        { x: 0, y: 100 },
        { x: 100, y: 100 },
        { x: 200, y: 100 },
        aperture,
      ),
    ).toBe(true)
    // Long edge whose AABB covers (100, 100) but chord passes far away
    expect(
      edgeIntersectsAperture(
        { x: 0, y: 0 },
        { x: 0, y: 200 },
        { x: 200, y: 200 },
        aperture,
      ),
    ).toBe(false)
    // Clamps label inside aperture when midpoint is outside
    const pt = getApertureLabelPoint(
      { x: 0, y: 100 },
      { x: 300, y: 100 },
      { x: 600, y: 100 },
      aperture,
    )
    expect(pt).toEqual({ x: 100, y: 100 })
  })

  test('resolves widthOf, rowAnchorY, compareBottomPortNodeIds, and timeline arcs', () => {
    const a = testNode('a', 0, 0)
    const b = testNode('b', 400, 200)
    const nodeById = new Map<string, MindMapNode>([
      ['a', a],
      ['b', b],
    ])
    const edge = testEdge('a', 'b')
    const heightOf = () => 40

    const widened = resolveEdgeAnchors(nodeById, edge, {
      heightOf,
      widthOf: (id) => (id === 'a' ? 320 : undefined),
      rowAnchorY: (id) => (id === 'a' ? 28 : undefined),
    })
    expect(widened?.from.point).toEqual({ x: 320, y: 28 })
    expect(widened?.to.point).toEqual({ x: 400, y: 220 })

    const compare = resolveEdgeAnchors(nodeById, edge, {
      heightOf,
      compareBottomPortNodeIds: new Set(['a']),
    })
    expect(compare?.from.point).toEqual({ x: 100, y: 40 })
    expect(compare?.from.direction).toEqual({ x: 0, y: 1 })
    expect(compare?.to.point).toEqual({ x: 500, y: 200 })
    expect(compare?.to.direction).toEqual({ x: 0, y: -1 })

    const arc = buildTimelineArc(widened!.from, widened!.to)
    expect(arc.midpoint.y).toBeLessThan(Math.min(a.y, b.y))
    expect(arc.from.point).toEqual({ x: 160, y: 0 })
    expect(arc.to.point).toEqual({ x: 500, y: 200 })
  })
})

describe('useExploreStore', () => {
  afterEach(() => {
    useExploreStore.getState().resetExplore()
  })

  test('resolves auto curtain mode at the 24-edge threshold', () => {
    expect(resolveCurtainMode('auto', AUTO_CURTAIN_EDGE_THRESHOLD - 1)).toBe(
      'all',
    )
    expect(resolveCurtainMode('auto', AUTO_CURTAIN_EDGE_THRESHOLD)).toBe('quiet')
    expect(resolveCurtainMode('stubs', 5)).toBe('stubs')
  })

  test('caps pulled proxies at 4 FIFO and resets cleanly', () => {
    const store = useExploreStore.getState()
    for (const id of ['n1', 'n2', 'n3', 'n4', 'n5']) {
      store.pullProxy(id)
    }
    expect(useExploreStore.getState().pulledProxyIds).toEqual([
      'n2',
      'n3',
      'n4',
      'n5',
    ])

    store.togglePinNodes(['n1', 'n2'])
    expect([...useExploreStore.getState().workingSetIds]).toEqual(['n1', 'n2'])
    store.togglePinNodes(['n1', 'n2'])
    expect(useExploreStore.getState().workingSetIds.size).toBe(0)

    store.onlyEdgeLabel('CITES', ['CITES', 'READS', 'WRITES'])
    expect([...useExploreStore.getState().hiddenEdgeLabels]).toEqual([
      'READS',
      'WRITES',
    ])
    store.showAllEdgeLabels()
    expect(useExploreStore.getState().hiddenEdgeLabels.size).toBe(0)

    store.openSummon({ sourceId: 'n1', portId: 'right', direction: 'out' })
    store.updateSummon({ query: 'auth', verb: 'READS', selectedIndex: 1 })
    expect(useExploreStore.getState().summon).toEqual({
      sourceId: 'n1',
      portId: 'right',
      direction: 'out',
      query: 'auth',
      verb: 'READS',
      selectedIndex: 1,
    })

    store.resetExplore()
    const reset = useExploreStore.getState()
    expect(reset.pulledProxyIds).toEqual([])
    expect(reset.summon).toBeNull()
    expect(reset.curtainMode).toBe('auto')
    expect(reset.semanticEdgeStyles).toBe(true)
  })
})
