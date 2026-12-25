import { describe, expect, test } from 'vitest'
import { createCrmNetworkDocument } from '../../graph/presets/crm-network'
import { createSystemArchitectureDocument } from '../../graph/presets/system-architecture'
import { intersects } from '../../graph/geometry'
import { computeGraphColumns } from './graph-columns'

const sizeOf = () => ({ width: 232, height: 36 })

describe('Graph columns', () => {
  test.each(['list', 'grid', 'table'] as const)(
    'groups %s by the type default',
    (view) => {
      const doc = createCrmNetworkDocument()
      const type = 'entity:deal'
      const deal = doc.entityTypes!.find((entity) => entity.type === type)!
      deal.defaultGroupBy = 'stage'
      const layout = computeGraphColumns(
        doc,
        {
          kind: 'graph',
          columns: { [type]: { view } },
        },
        sizeOf,
      )
      const header = layout.headers.find((entry) => entry.entityType === type)!
      expect(header.bands!.length).toBeGreaterThan(1)
      expect(header.bands!.reduce((sum, band) => sum + band.count, 0)).toBe(
        header.count,
      )
      expect(header.isUnfolded).toBe(view === 'table')
      const points = doc.nodes
        .filter((node) => node.type === type)
        .map((node) => layout.positions.get(node.id)!)
      expect(new Set(points.map((point) => point.x)).size > 1).toBe(
        view === 'grid',
      )
      for (const band of header.bands!) {
        const { x, y, height, width } = band.rect
        if (view === 'grid')
          expect(width).toBeLessThanOrEqual(header.rect.width)
        else expect(width).toBe(header.rect.width)
        expect(
          points.filter(
            (p) =>
              p.x >= x &&
              p.x + 232 <= x + width &&
              p.y >= y + 30 &&
              p.y + 36 <= y + height,
          ),
        ).toHaveLength(band.count)
      }
    },
  )

  test('Service runtime groups pack together with even insets and clear taller cards', () => {
    const doc = createSystemArchitectureDocument()
    const type = 'entity:service'
    const layout = computeGraphColumns(
      doc,
      {
        kind: 'graph',
        columns: { [type]: { view: 'grid', groupBy: 'runtime' } },
      },
      (node) => ({ width: 232, height: node.id === 'svc-auth' ? 64 : 36 }),
    )
    const header = layout.headers.find((entry) => entry.entityType === type)!
    const groups = header.bands!
    expect(groups.map((b) => b.count)).toEqual([1, 5, 1, 4, 3])
    const [elixir, go, python, rust] = groups.map((b) => b.rect)
    expect(elixir.width).toBe(232 + 24)
    expect(go.y).toBe(elixir.y)
    expect(go.x - elixir.x - elixir.width).toBe(24)
    expect(python.y - elixir.y - elixir.height).toBe(24)
    expect(rust.width).toBe(2 * 232 + 12 + 24)
    const point = (id: string) => layout.positions.get(id)!
    expect(point('svc-auth')).toEqual({ x: go.x + 12, y: go.y + 30 + 12 })
    expect(point('svc-users').x - point('svc-auth').x).toBe(232 + 12)
    expect(point('svc-inventory').y - point('svc-auth').y).toBe(64 + 12)
    expect(go.y + go.height - point('svc-analytics').y).toBe(36 + 12)
    for (const [i, group] of groups.entries()) {
      expect(group.rect.x + group.rect.width).toBeLessThanOrEqual(
        header.rect.x + header.rect.width,
      )
      for (const other of groups.slice(i + 1)) {
        expect(intersects(group.rect, other.rect)).toBe(false)
      }
    }
  })

  test('independent tables, a grid, and an explicit ungrouped list share the canvas', () => {
    const doc = createCrmNetworkDocument()
    doc.entityTypes!.find((e) => e.type === 'entity:deal')!.defaultGroupBy =
      'stage'
    const { headers, positions, bounds } = computeGraphColumns(
      doc,
      {
        kind: 'graph',
        columns: {
          'entity:deal': { groupBy: null },
          'entity:location': { view: 'table', groupBy: 'country' },
          'entity:company': { view: 'table' },
          'entity:person': { view: 'grid' },
        },
      },
      sizeOf,
    )
    expect(headers.filter((h) => h.isUnfolded)).toHaveLength(2)
    expect(
      headers.find((h) => h.entityType === 'entity:deal')?.bands,
    ).toBeUndefined()
    expect(headers[0].columns?.some((c) => c.key === 'country')).toBe(true)
    expect(headers[1].columns?.some((c) => c.key === 'country')).toBe(false)
    expect(positions.size).toBe(doc.nodes.length)
    for (const [index, header] of headers.entries()) {
      const right = header.rect.x + header.rect.width
      expect(right).toBeLessThanOrEqual(bounds!.x + bounds!.width)
      if (headers[index + 1])
        expect(right).toBeLessThan(headers[index + 1].rect.x)
    }
  })
})
