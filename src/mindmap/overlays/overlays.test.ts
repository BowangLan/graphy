import { describe, expect, it, vi } from 'vitest'
import { intersectRayWithRect, packIntervals1D } from './draw-screen-chrome'
import { drawWorldUnderlay } from './draw-world-chrome'
import { createHitRegistry } from './hit-registry'
import { formatCompactDelta } from './tokens'

describe('createHitRegistry', () => {
  it('returns the topmost world target at a point and clears without reallocating', () => {
    const hits = createHitRegistry()
    hits.addWorld({
      kind: 'pivot-cell',
      rowKey: 'r1',
      colKey: 'c1',
      isEmpty: true,
      rect: { x: 0, y: 0, width: 100, height: 40 },
    })
    hits.addWorld({
      kind: 'sheet-toggle',
      entityType: 'entity:deal',
      rect: { x: 20, y: 10, width: 60, height: 20 },
    })

    expect(hits.findWorldAt({ x: 30, y: 15 })?.kind).toBe('sheet-toggle')
    expect(hits.findWorldAt({ x: 5, y: 5 })?.kind).toBe('pivot-cell')
    expect(hits.findWorldAt({ x: 150, y: 15 })).toBeNull()

    hits.clearWorld()
    expect(hits.findWorldAt({ x: 30, y: 15 })).toBeNull()
  })

  it('tracks screen targets independently from world targets', () => {
    const hits = createHitRegistry()
    hits.addScreen({
      kind: 'portal-chip',
      nodeId: 'n2',
      anchorId: 'n1',
      verb: 'REVIEWS',
      label: 'Derek Cho',
      rect: { x: 16, y: 100, width: 150, height: 24 },
    })
    hits.addScreen({
      kind: 'bearing-tick',
      nodeId: 'n3',
      label: 'Alert Node',
      category: 'hygiene',
      rect: { x: 0, y: 200, width: 14, height: 14 },
    })

    expect(hits.findScreenAt({ x: 50, y: 112 })?.kind).toBe('portal-chip')
    expect(hits.findScreenAt({ x: 4, y: 206 })?.kind).toBe('bearing-tick')

    hits.clearWorld()
    expect(hits.findScreenAt({ x: 50, y: 112 })?.kind).toBe('portal-chip')

    hits.clearScreen()
    expect(hits.findScreenAt({ x: 50, y: 112 })).toBeNull()
  })
})

it('opens type editing only on graph headers and preserves the sheet button', () => {
  const hits = createHitRegistry()
  const ctx = {
    save() {}, restore() {}, fillRect() {}, setLineDash() {}, strokeRect() {}, beginPath() {}, moveTo() {},
    lineTo() {}, stroke() {}, fillText() {}, measureText: () => ({ width: 20 }),
  } as unknown as CanvasRenderingContext2D
  const entityType = 'entity:person'
  const header = {
    entityType,
    label: 'Person',
    count: 2,
    rect: { x: 0, y: 0, width: 232, height: 42 },
    isUnfolded: false,
  } as const
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }))
  try {
    for (const editableHeaders of [true, false]) {
      drawWorldUnderlay(
        ctx,
        {
          editableHeaders,
          sheetHeaders: [header],
          document: {
            nodes: [],
            edges: [],
            entityTypes: [
              {
                type: entityType,
                label: 'Person',
                icon: 'person',
                color: 'blue',
                colorMode: 'none',
              },
            ],
          },
        },
        (item) => item,
        hits,
      )
      const title = hits.findWorldAt({ x: 10, y: 21 })
      if (editableHeaders) {
        expect(title).toMatchObject({ kind: 'edit-entity-type', entityType })
      } else {
        expect(title).toBeNull()
      }
      expect(hits.findWorldAt({ x: 221, y: 21 })?.kind).toBe('sheet-toggle')
    }
    drawWorldUnderlay(
      ctx,
      {
        editableHeaders: true,
        sheetHeaders: [{
          ...header,
          isUnfolded: true,
          columns: [{ key: '__label', label: 'Name', x: 0, width: 232 }],
        }],
        document: { nodes: [], edges: [] },
      },
      (item) => item,
      hits,
    )
    expect(hits.findWorldAt({ x: 10, y: -16 })?.kind).toBe('edit-entity-type')
    expect(hits.findWorldAt({ x: 215, y: -16 })?.kind).toBe('sheet-toggle')
    expect(hits.findWorldAt({ x: 10, y: 21 })?.kind).toBe('sheet-sort')
  } finally {
    vi.unstubAllGlobals()
  }
})

describe('intersectRayWithRect (Liang–Barsky)', () => {
  const bounds = { x: 16, y: 68, width: 968, height: 668 }

  it('intersects each of the four viewport edges cleanly', () => {
    const center = { x: 500, y: 400 }

    const left = intersectRayWithRect(center, { x: -500, y: 400 }, bounds)
    expect(left?.edge).toBe('left')
    expect(left?.point.x).toBeCloseTo(16, 4)
    expect(left?.point.y).toBeCloseTo(400, 4)

    const right = intersectRayWithRect(center, { x: 1600, y: 400 }, bounds)
    expect(right?.edge).toBe('right')
    expect(right?.point.x).toBeCloseTo(984, 4)

    const top = intersectRayWithRect(center, { x: 500, y: -300 }, bounds)
    expect(top?.edge).toBe('top')
    expect(top?.point.y).toBeCloseTo(68, 4)

    const bottom = intersectRayWithRect(center, { x: 500, y: 1500 }, bounds)
    expect(bottom?.edge).toBe('bottom')
    expect(bottom?.point.y).toBeCloseTo(736, 4)
  })
})

describe('packIntervals1D', () => {
  it('separates overlapping chips cleanly within bounds', () => {
    const starts = packIntervals1D(
      [
        { idealCenter: 100, length: 24 },
        { idealCenter: 102, length: 24 },
        { idealCenter: 105, length: 24 },
      ],
      68,
      600,
      6,
    )
    expect(starts).toHaveLength(3)
    expect(starts[0]).toBeGreaterThanOrEqual(68)
    expect(starts[1]).toBeGreaterThanOrEqual(starts[0] + 30)
    expect(starts[2]).toBeGreaterThanOrEqual(starts[1] + 30)
    expect(starts[2] + 24).toBeLessThanOrEqual(600)
  })
})

describe('formatCompactDelta', () => {
  it('formats signed currency deltas compactly', () => {
    expect(formatCompactDelta(-285000, '$285,000')).toBe('-$285K')
    expect(formatCompactDelta(285000, '$285,000')).toBe('+$285K')
    expect(formatCompactDelta(1250000, '$1,250,000')).toBe('+$1.3M')
  })
})

describe('unified Group chrome rendering & hit registration', () => {
  it('registers group-drag, group-menu, group-tidy, and group-sort hit targets aligned with content padding', () => {
    const hits = createHitRegistry()
    const ctx = {
      save() {},
      restore() {},
      fillRect() {},
      setLineDash() {},
      strokeRect() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      stroke() {},
      fillText() {},
      measureText: () => ({ width: 24 }),
    } as unknown as CanvasRenderingContext2D

    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }))
    try {
      drawWorldUnderlay(
        ctx,
        {
          groups: [
            {
              id: 'prop:stage:Won',
              kind: 'property',
              label: 'Won',
              count: 3,
              summary: '$450,000',
              rect: { x: 0, y: 0, width: 320, height: 220 },
              headerRect: { x: 0, y: 0, width: 320, height: 34 },
              itemStyle: 'table',
              isDirty: true,
              draggable: true,
              supportsItemStyle: true,
              nodeIds: ['d1', 'd2', 'd3'],
              tableHeaderRect: { x: 12, y: 46, width: 296, height: 32 },
              columns: [{ key: '__label', label: 'Name', x: 12, width: 296 }],
            },
          ],
        },
        (item) => item,
        hits,
      )

      // Left grip area (inset 12px = GROUP_PAD) hits group-drag
      expect(hits.findWorldAt({ x: 14, y: 17 })).toMatchObject({
        kind: 'group-drag',
        groupId: 'prop:stage:Won',
      })
      // Right More (⋯) button sits 7px from top/right/bottom so dots align at 320 - 12 = 308
      expect(hits.findWorldAt({ x: 300, y: 17 })).toMatchObject({
        kind: 'group-menu',
        groupId: 'prop:stage:Won',
        rect: { x: 293, y: 7, width: 20, height: 20 },
      })
      // Tidy button beside More button hits group-tidy
      expect(hits.findWorldAt({ x: 265, y: 17 })).toMatchObject({
        kind: 'group-tidy',
        groupId: 'prop:stage:Won',
      })
      // Table column header hits group-sort
      expect(hits.findWorldAt({ x: 40, y: 60 })).toMatchObject({
        kind: 'group-sort',
        groupId: 'prop:stage:Won',
        key: '__label',
      })
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

it('registers group sort targets independently of the sheet header fallback', () => {
  const hits = createHitRegistry()
  const ctx = {
    save() {}, restore() {}, fillRect() {}, strokeRect() {}, setLineDash() {},
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillText() {},
    measureText: () => ({ width: 20 }),
  } as unknown as CanvasRenderingContext2D
  const rect = { x: 0, y: 0, width: 200, height: 30 }
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }))
  try {
    drawWorldUnderlay(ctx, {
      groups: [{
        id: 'people', kind: 'entity-type', entityType: 'entity:person', label: 'Person',
        count: 0, nodeIds: [], itemStyle: 'table', isDirty: false, draggable: false, supportsItemStyle: false,
        rect: { ...rect, height: 90 }, headerRect: rect, tableHeaderRect: { ...rect, y: 30 },
        columns: [
          { x: 0, width: 100, key: '__label', label: 'Name' },
          { x: 100, width: 100, key: 'count', label: 'Count', isRollup: true, rollupId: 'total' },
        ],
      }],
    }, item => item, hits)
    expect(hits.findWorldAt({ x: 150, y: 45 })).toMatchObject({
      kind: 'group-sort', groupId: 'people', entityType: 'entity:person', key: 'count', rollupId: 'total',
    })
  } finally {
    vi.unstubAllGlobals()
  }
})
