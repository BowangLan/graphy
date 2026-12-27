import { describe, expect, test } from 'vitest'
import type { Size } from '../../geometry'
import { intersects } from '../geometry'
import type { MindMapNode } from '../model'
import { getNodeSpec } from '../node-types'
import { createCrmNetworkDocument } from '../presets/crm-network'
import { createKnowledgeGraphDocument } from '../presets/knowledge-graph'
import { createSystemArchitectureDocument } from '../presets/system-architecture'
import {
  computeCardGridGroupsLayout,
  computeEntityTypeGroupsLayout,
  computeFloatingSatellites,
  computeFreeformFramesLayout,
  computePropertyGroupsLayout,
  findGroupAtPoint,
  GROUP_HEADER_H,
  GROUP_PAD,
  GROUP_SHEET_ROW_HEIGHT,
  type GroupItemStyle,
} from './groups'

const sizeOf = (node: MindMapNode): Size => getNodeSpec(node.type).size

describe('Unified Group container engine', () => {
  test.each<GroupItemStyle>(['list', 'grid', 'table', 'free'])(
    'Property groups support %s item style and nested sub-groups uniformly',
    (itemStyle) => {
      const crm = createCrmNetworkDocument()
      const res = computePropertyGroupsLayout(
        crm,
        { entityType: 'entity:deal', propertyKey: 'stage' },
        { defaultItemStyle: itemStyle, subGroupBy: 'quarter' },
        sizeOf,
      )
      expect(res.groups.length).toBeGreaterThanOrEqual(3)
      const dealCount = crm.nodes.filter((n) => n.type === 'entity:deal').length
      expect(res.positions.size).toBe(dealCount)
      for (const group of res.groups) {
        expect(group.itemStyle).toBe(itemStyle)
        expect(group.draggable).toBe(true)
        expect(group.supportsItemStyle).toBe(true)
        expect(group.subGroups?.length).toBeGreaterThan(0)
        expect(group.dropTarget?.previewLabel).toMatch(/^Stage → /)
        for (const sub of group.subGroups ?? []) {
          expect(sub.kind).toBe('subgroup')
          expect(sub.itemStyle).toBe(itemStyle)
          expect(sub.dropTarget?.changes).toHaveLength(2)
        }
      }
      if (itemStyle === 'table') {
        expect(res.tableColumnsByNodeId.size).toBe(dealCount)
        expect(res.widthByNodeId.size).toBe(dealCount)
      }
    },
  )

  test('Per-group itemStyle override lets one Board lane render as Table while others stay List', () => {
    const crm = createCrmNetworkDocument()
    const res = computePropertyGroupsLayout(
      crm,
      { entityType: 'entity:deal', propertyKey: 'stage' },
      {
        defaultItemStyle: 'list',
        groupItemStyles: { 'prop:stage:Negotiation': 'table' },
      },
      sizeOf,
    )
    const neg = res.groups.find((g) => g.id === 'prop:stage:Negotiation')!
    const other = res.groups.find((g) => g.id !== 'prop:stage:Negotiation')!
    expect(neg.itemStyle).toBe('table')
    expect(neg.columns?.length).toBeGreaterThan(1)
    expect(other.itemStyle).toBe('list')
    expect(other.columns).toBeUndefined()
    for (const id of neg.nodeIds) {
      expect(res.tableColumnsByNodeId.has(id)).toBe(true)
      expect(res.widthByNodeId.get(id)).toBeGreaterThan(300)
    }
    for (const id of other.nodeIds) {
      expect(res.tableColumnsByNodeId.has(id)).toBe(false)
    }
  })

  test('Group 2D offsets translate the container, sub-groups, and member nodes without mutating document', () => {
    const crm = createCrmNetworkDocument()
    const baseline = computeEntityTypeGroupsLayout(crm, {}, sizeOf)
    const targetId = baseline.groups[0].id
    const moved = computeEntityTypeGroupsLayout(
      crm,
      { groupOffsets: { [targetId]: { x: 140, y: -80 } } },
      sizeOf,
    )
    const g0 = baseline.groups[0]
    const g1 = moved.groups[0]
    expect(g1.isDirty).toBe(true)
    expect(g1.rect.x - g0.rect.x).toBe(140)
    expect(g1.rect.y - g0.rect.y).toBe(-80)
    for (const id of g0.nodeIds) {
      const p0 = baseline.positions.get(id)!
      const p1 = moved.positions.get(id)!
      expect(p1.x - p0.x).toBe(140)
      expect(p1.y - p0.y).toBe(-80)
    }
  })

  test('Free item style stores group-local offsets and carries them when the Group moves', () => {
    const sys = createSystemArchitectureDocument()
    const groupId = 'type:entity:service'
    const base = computeEntityTypeGroupsLayout(
      sys,
      {
        onlyEntityType: 'entity:service',
        defaultItemStyle: 'free',
        freeNodeOffsets: { [groupId]: { 'svc-auth': { x: 40, y: 25 } } },
      },
      sizeOf,
    )
    expect(base.groups[0].isDirty).toBe(true)
    const pBase = base.positions.get('svc-auth')!
    const pAuto = base.autoPositions.get('svc-auth')!
    expect(pBase.x - pAuto.x).toBe(40)
    expect(pBase.y - pAuto.y).toBe(25)

    const moved = computeEntityTypeGroupsLayout(
      sys,
      {
        onlyEntityType: 'entity:service',
        defaultItemStyle: 'free',
        groupOffsets: { [groupId]: { x: 100, y: 50 } },
        freeNodeOffsets: { [groupId]: { 'svc-auth': { x: 40, y: 25 } } },
      },
      sizeOf,
    )
    const pMoved = moved.positions.get('svc-auth')!
    expect(pMoved.x - pBase.x).toBe(100)
    expect(pMoved.y - pBase.y).toBe(50)
  })

  test('expanding a Free Group left or up keeps the offset origin for the next drag', () => {
    const id = 'svc-auth'
    const layout = computeEntityTypeGroupsLayout(
      createSystemArchitectureDocument(),
      {
        defaultItemStyle: 'free',
        freeNodeOffsets: { 'type:entity:service': { [id]: { x: -40, y: -25 } } },
      },
      sizeOf,
    )
    const placed = layout.positions.get(id)!
    const origin = layout.autoPositions.get(id)!
    expect(placed.x - origin.x).toBe(-40)
    expect(placed.y - origin.y).toBe(-25)
  })

  test('2D Card-Grid Matrix emits column Groups with aligned matrix-cell Sub-Groups and atomic drop targets', () => {
    const crm = createCrmNetworkDocument()
    const res = computeCardGridGroupsLayout(
      crm,
      { entityType: 'entity:deal', colKey: 'stage', rowKey: 'quarter' },
      { defaultItemStyle: 'list' },
      sizeOf,
    )
    expect(res.cardGridMeta).toBeDefined()
    expect(res.groups.length).toBeGreaterThanOrEqual(3)
    const firstCol = res.groups[0]
    expect(firstCol.subGroups?.length).toBe(res.cardGridMeta!.rows.length)
    const cell = firstCol.subGroups![0]
    expect(cell.kind).toBe('matrix-cell')
    expect(cell.dropTarget?.changes).toHaveLength(2)
    expect(cell.dropTarget?.previewLabel).toContain('Stage →')
    expect(cell.dropTarget?.previewLabel).toContain('Quarter →')

    const center = {
      x: cell.rect.x + cell.rect.width / 2,
      y: cell.rect.y + cell.rect.height / 2,
    }
    expect(findGroupAtPoint(res.groups, center)?.id).toBe(cell.id)
  })

  test('Manual Freeform Frames render with unified GroupContainer grammar in both Free and List styles', () => {
    const crm = createCrmNetworkDocument()
    const deals = crm.nodes.filter((n) => n.type === 'entity:deal').slice(0, 3)
    const freeRes = computeFreeformFramesLayout(
      crm,
      [{ id: 'f1', label: 'Priority Deals', nodeIds: deals.map((d) => d.id) }],
      {},
      sizeOf,
    )
    expect(freeRes.groups).toHaveLength(1)
    expect(freeRes.groups[0].kind).toBe('frame')
    expect(freeRes.groups[0].itemStyle).toBe('free')
    expect(freeRes.groups[0].count).toBe(3)

    const tableRes = computeFreeformFramesLayout(
      crm,
      [{ id: 'f1', label: 'Priority Deals', nodeIds: deals.map((d) => d.id) }],
      { groupItemStyles: { 'frame:f1': 'table' } },
      (node) => ({ ...sizeOf(node), height: GROUP_SHEET_ROW_HEIGHT }),
    )
    expect(tableRes.groups[0].itemStyle).toBe('table')
    expect(tableRes.tableColumnsByNodeId.size).toBe(3)
  })

  test('List view has symmetric GROUP_PAD inset on left, right, top, and bottom', () => {
    const crm = createCrmNetworkDocument()
    const res = computePropertyGroupsLayout(
      crm,
      { entityType: 'entity:deal', propertyKey: 'stage' },
      { defaultItemStyle: 'list' },
      sizeOf,
    )
    const nodeById = new Map(crm.nodes.map((n) => [n.id, n]))
    const bottomGaps: number[] = []
    for (const group of res.groups) {
      expect(group.nodeIds.length).toBeGreaterThan(0)
      for (const id of group.nodeIds) {
        const pos = res.positions.get(id)!
        const width = res.widthByNodeId.get(id) ?? sizeOf(nodeById.get(id)!).width
        expect(pos.x - group.rect.x).toBe(GROUP_PAD)
        expect(group.rect.x + group.rect.width - (pos.x + width)).toBe(GROUP_PAD)
      }
      const firstPos = res.positions.get(group.nodeIds[0])!
      expect(firstPos.y - (group.rect.y + GROUP_HEADER_H)).toBe(GROUP_PAD)
      const lastId = group.nodeIds[group.nodeIds.length - 1]
      const lastPos = res.positions.get(lastId)!
      const lastH = sizeOf(nodeById.get(lastId)!).height
      bottomGaps.push(group.rect.y + group.rect.height - (lastPos.y + lastH))
    }
    expect(Math.min(...bottomGaps)).toBe(GROUP_PAD)
  })

  test('computeFloatingSatellites stacks unshown incoming on left and outgoing on right with zero duplicates', () => {
    const kg = createKnowledgeGraphDocument()
    const paperIds = new Set(
      kg.nodes.filter((n) => n.type === 'entity:paper').map((n) => n.id),
    )
    const paper = kg.nodes.find((n) => n.type === 'entity:paper')!
    const anchorRect = { x: 0, y: 0, width: 232, height: 48 }
    const result = computeFloatingSatellites(
      kg,
      paper.id,
      anchorRect,
      paperIds,
      sizeOf,
    )
    // No already-visible paper is duplicated as a satellite.
    for (const sat of result.satellites) {
      expect(paperIds.has(sat.node.id)).toBe(false)
      if (sat.role === 'incoming') {
        expect(sat.position.x + sizeOf(sat.node).width).toBeLessThan(anchorRect.x)
      } else {
        expect(sat.position.x).toBeGreaterThan(anchorRect.x + anchorRect.width)
      }
    }
    // Check zero overlaps among satellites
    const rects = result.satellites.map((s) => ({
      ...s.position,
      ...sizeOf(s.node),
    }))
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        expect(intersects(rects[i], rects[j])).toBe(false)
      }
    }
  })
})
