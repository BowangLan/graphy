import type { GetPosition } from '../../canvas/motion'
import type { Point, Rect } from '../../geometry'
import { contains } from '../../graph/geometry'
import type { HeightOf, WidthOf } from '../../graph/layout'
import type { AxisGeometry } from '../../graph/layouts/axis'
import type { CompareGeometry } from '../../graph/layouts/compare'
import type { CorralGeometry } from '../../graph/layouts/corral'
import type { GravityGeometry } from '../../graph/layouts/gravity'
import {
  GROUP_HEADER_H,
  GROUP_PAD,
  translateGroup,
  type CardGridMeta,
  type GroupContainer,
  type GroupSort,
} from '../../graph/layouts/groups'
import type { RibbonGeometry } from '../../graph/layouts/path-ribbon'
import type { PivotGeometry } from '../../graph/layouts/pivot-matrix'
import { BAND_HEADER_H, type SheetColumnHeader } from '../../graph/layouts/sheet-columns'
import type { EntityNodeType, MindMapDocument, MindMapNode } from '../../graph/model'
import { getEntityTypeConfig, getNodeSpec } from '../../graph/node-types'
import { formatAggValue } from '../../graph/queries/properties'
import type { HitRegistry } from './hit-registry'
import { drawCrispRect, formatCompactDelta, readChromeTokens, truncateText, type ChromeTokens } from './tokens'

export type AxisDragPreview = {
  nodeId: string
  targetLaneKey: string | null
  deltaValue?: number
  sampleRaw?: string
}

export type GroupDropPreview = {
  nodeId: string
  targetGroupId: string | null
  previewLabel?: string
  deltaValue?: number
  sampleRaw?: string
}

export type ActiveGroupDrag = {
  groupId: string
  delta: Point
}

export type SummonFootprint = {
  nodeId: string
  home: Point
  current: Point
  width: number
  height: number
}

export type GhostSlotPreview = {
  point: Point
  label: string
  verb: string
  colorToken?: string
  cycleHint: string
}

export type WorldChromeScene = {
  document?: MindMapDocument
  heightOf?: HeightOf
  widthOf?: WidthOf
  hoveredWorldPoint?: Point | null
  /** Unified Group containers rendered by the single monochrome container grammar. */
  groups?: readonly GroupContainer[]
  /** Live delta while dragging a Group container (zero spring lag). */
  activeGroupDrag?: ActiveGroupDrag | null
  /** Active drop preview while dragging a node over a writable Group target. */
  groupDropPreview?: GroupDropPreview | null
  /** Active view-wide sort for unified Group table headers. */
  activeGroupSort?: GroupSort | null
  /** Active soloed Group ID (dims peer groups). */
  soloGroupId?: string | null
  /** Optional 2D Card-Grid row headers & grand total. */
  cardGridMeta?: CardGridMeta | null
  /** Optional timeline ruler above chronological Property groups. */
  timelineMeta?: { propertyKey: string } | null
  /** Sheet / column headers and controls. */
  editableHeaders?: boolean
  sheetHeaders?: readonly SheetColumnHeader[]
  sheetSortBy?: ReadonlyMap<EntityNodeType, { key: string; dir: 'asc' | 'desc' }>
  sheetGroupBy?: ReadonlyMap<EntityNodeType, string>
  sheetAlignNeighbors?: ReadonlySet<EntityNodeType> | boolean
  sheetFilterActive?: ReadonlySet<EntityNodeType> | boolean
  /** Elastic Axis-Morph lanes & live drag delta preview. */
  axisGeometry?: AxisGeometry | null
  dragPreview?: AxisDragPreview | null
  /** Spatial Gravity Lens frame & concentric hop rings. */
  gravityGeometry?: GravityGeometry | null
  /** Compare Dock frames for shared and unique neighbor columns. */
  compareGeometry?: CompareGeometry | null
  /** Pivot Matrix (card-grid or zero-DOM relation-matrix). */
  pivotGeometry?: PivotGeometry | null
  /** Path Ribbon hop columns, origin silhouettes, and expand triggers. */
  ribbonGeometry?: RibbonGeometry | null
  originPositions?: ReadonlyMap<string, Point> | null
  /** Hygiene Corral staging & target frames + suggested rescue wires. */
  corralGeometry?: CorralGeometry | null
  /** Summoned node footprints & ghost slot card preview. */
  summonFootprints?: readonly SummonFootprint[]
  ghostSlot?: GhostSlotPreview | null
  /** World overlays drawn after HTML-in-Canvas items. */
  provenanceBadges?: ReadonlyMap<string, string> | null
  nodeBadges?: ReadonlyMap<string, string> | null
  missingNotchIds?: ReadonlySet<string> | null
  workingSetIds?: ReadonlySet<string> | null
}

function getLiveNodeRect(
  node: MindMapNode,
  getPosition: GetPosition,
  heightOf?: HeightOf,
  widthOf?: WidthOf,
): Rect {
  const pos = getPosition(node)
  const { size } = getNodeSpec(node.type)
  return {
    x: pos.x,
    y: pos.y,
    width: widthOf?.(node.id) ?? size.width,
    height: heightOf?.(node.id) ?? size.height,
  }
}

function isEntityFlagActive(
  flag: ReadonlySet<EntityNodeType> | boolean | undefined,
  entityType: EntityNodeType,
): boolean {
  if (typeof flag === 'boolean') return flag
  return Boolean(flag?.has(entityType))
}

function isHovered(rect: Rect, hoveredWorldPoint: Point | null | undefined): boolean {
  return hoveredWorldPoint ? contains(rect, hoveredWorldPoint) : false
}

/**
 * Draws all zero-DOM world-space frames, headers, matrix cells, guides, and
 * registers interactive hit targets for the current paint pass.
 */
export function drawWorldUnderlay(
  ctx: CanvasRenderingContext2D,
  scene: WorldChromeScene,
  getPosition: GetPosition,
  hits?: HitRegistry,
) {
  hits?.clearWorld()

  const hasUnifiedGroups = Boolean(scene.groups?.length)
  const hasUnderlay =
    hasUnifiedGroups ||
    Boolean(scene.sheetHeaders?.length) ||
    Boolean(scene.gravityGeometry) ||
    Boolean(scene.compareGeometry) ||
    Boolean(scene.pivotGeometry) ||
    Boolean(scene.ribbonGeometry) ||
    Boolean(scene.corralGeometry) ||
    Boolean(scene.summonFootprints?.length) ||
    Boolean(scene.ghostSlot)

  if (!hasUnderlay) return

  const tokens = readChromeTokens(ctx.canvas)

  if (hasUnifiedGroups) {
    drawUnifiedGroupsChrome(ctx, scene, tokens, hits)
  } else {
    if (scene.sheetHeaders && scene.sheetHeaders.length > 0) {
      drawSheetHeaders(ctx, scene, tokens, hits)
    }
    // Lanes and card grids are drawn by their Group containers.
    if (scene.pivotGeometry?.mode === 'card-grid') {
      // An empty grid has no Groups, but still shows the grand total.
      const { gridRect, grandTotalText } = scene.pivotGeometry
      drawGridTotal(
        ctx,
        tokens,
        { x: gridRect.x - 148, y: gridRect.y - 38, width: 148, height: 38 },
        grandTotalText ?? 'TOTAL',
        8,
      )
    } else if (scene.pivotGeometry) {
      drawPivotChrome(ctx, scene.pivotGeometry, scene.hoveredWorldPoint, tokens, hits)
    }
  }
  if (scene.gravityGeometry) {
    drawGravityChrome(ctx, scene.gravityGeometry, tokens)
  }
  if (scene.compareGeometry) {
    drawCompareChrome(ctx, scene.compareGeometry, tokens)
  }
  if (scene.ribbonGeometry) {
    drawRibbonChrome(ctx, scene.ribbonGeometry, scene, getPosition, tokens, hits)
  }
  if (scene.corralGeometry) {
    drawCorralChrome(ctx, scene.corralGeometry, scene, getPosition, tokens, hits)
  }
  if (scene.summonFootprints && scene.summonFootprints.length > 0) {
    drawSummonFootprints(ctx, scene.summonFootprints, tokens)
  }
  if (scene.ghostSlot) {
    drawGhostSlot(ctx, scene.ghostSlot, tokens)
  }
}

/**
 * Draws post-item world overlays (provenance chips, topology/hygiene badges,
 * missing-property danger notches, and working-set pin notches).
 */
export function drawWorldOverlay(
  ctx: CanvasRenderingContext2D,
  scene: WorldChromeScene,
  getPosition: GetPosition,
) {
  const { document, heightOf, widthOf, provenanceBadges, nodeBadges, missingNotchIds, workingSetIds } = scene

  if (!document) return

  if (!provenanceBadges?.size && !nodeBadges?.size && !missingNotchIds?.size && !workingSetIds?.size) return
  const tokens = readChromeTokens(ctx.canvas)
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const chip = (text: string, right: number, top: number, height: number, pad: number, stroke: string) => {
    const width = Math.ceil(ctx.measureText(text).width) + pad * 2
    const x = right - width
    const y = top - height - 2
    drawCrispRect(ctx, { x, y, width, height }, { fill: tokens.surface, stroke })
    ctx.fillStyle = tokens.foreground
    ctx.fillText(text, x + width / 2, y + height / 2 + 0.5)
    return x - 4
  }

  for (const node of document.nodes) {
    const pinned = workingSetIds?.has(node.id)
    const missing = missingNotchIds?.has(node.id)
    const contribution = provenanceBadges?.get(node.id)
    const badge = nodeBadges?.get(node.id)
    if (!pinned && !missing && !contribution && !badge) continue
    const { x, y, width } = getLiveNodeRect(node, getPosition, heightOf, widthOf)
    let right = x + width
    if (pinned) {
      ctx.fillStyle = tokens.foreground
      ctx.fillRect(x, y, 4, 4)
    }
    if (missing) {
      ctx.fillStyle = tokens.danger
      ctx.fillRect(right - 5, y, 5, 5)
    }
    if (contribution) {
      ctx.font = `500 11px ${tokens.fontFamily}`
      right = chip(contribution, right, y, 18, 5, tokens.foreground)
    }
    if (badge) {
      ctx.font = `500 10px ${tokens.fontFamily}`
      chip(badge, right, y, 16, 4, tokens.borderStrong)
    }
  }
  ctx.restore()
}

function drawGridTotal(
  ctx: CanvasRenderingContext2D,
  tokens: ChromeTokens,
  rect: Rect,
  label: string,
  inset: number,
) {
  drawCrispRect(ctx, rect, { fill: tokens.surface, stroke: tokens.borderStrong })
  ctx.save()
  ctx.font = `600 11px ${tokens.fontFamily}`
  ctx.fillStyle = tokens.foreground
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(truncateText(ctx, label, rect.width - 16), rect.x + inset, rect.y + rect.height / 2 + 0.5)
  ctx.restore()
}

// ---------------------------------------------------------------------------
// 1. Sheet / Column Headers
// ---------------------------------------------------------------------------

function drawGroupBands(ctx: CanvasRenderingContext2D, header: SheetColumnHeader, tokens: ChromeTokens) {
  if (header.bands && header.bands.length > 0) {
    ctx.save()
    ctx.font = `600 10px ${tokens.fontFamily}`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    for (const band of header.bands) {
      if (band.framed) {
        drawCrispRect(ctx, band.rect, {
          fill: tokens.background,
          stroke: tokens.border,
        })
      }
      const bandHeaderRect: Rect = {
        x: band.rect.x,
        y: band.rect.y,
        width: band.rect.width,
        height: BAND_HEADER_H,
      }
      drawCrispRect(ctx, bandHeaderRect, {
        fill: tokens.hover,
        stroke: tokens.border,
      })
      const bandText = `${band.label.toUpperCase()} · ${band.count}${
        band.aggregateText ? ` · ${band.aggregateText}` : ''
      }`
      ctx.fillStyle = tokens.foreground
      ctx.fillText(
        truncateText(ctx, bandText, bandHeaderRect.width - 16),
        bandHeaderRect.x + 10,
        bandHeaderRect.y + bandHeaderRect.height / 2 + 0.5,
      )
    }
    ctx.restore()
  }
}

function drawSheetHeaders(
  ctx: CanvasRenderingContext2D,
  scene: WorldChromeScene,
  tokens: ChromeTokens,
  hits?: HitRegistry,
) {
  const {
    sheetHeaders = [],
    sheetSortBy,
    sheetGroupBy,
    sheetAlignNeighbors,
    sheetFilterActive,
    hoveredWorldPoint,
    document,
  } = scene

  for (const header of sheetHeaders) {
    const typeConfig = getEntityTypeConfig(document?.entityTypes, header.entityType)
    const accent = typeConfig && typeConfig.colorMode !== 'none' ? tokens.nodeColor(typeConfig.color) : undefined

    if (!header.isUnfolded) {
      // Open-canvas column header: unboxed label + quiet icon action.
      const centerY = header.rect.y + header.rect.height / 2

      // Quiet ghost icon button on the right (framed + tooltip on hover).
      ctx.save()
      const btnSize = 22
      const btnRect: Rect = {
        x: header.rect.x + header.rect.width - btnSize,
        y: Math.round(centerY - btnSize / 2),
        width: btnSize,
        height: btnSize,
      }
      const editable = scene.editableHeaders && typeConfig
      if (editable) {
        hits?.addWorld({
          kind: 'edit-entity-type',
          entityType: header.entityType,
          rect: header.rect,
        })
      }
      // Register the sheet button last so it wins inside the header.
      const hovered = isHovered(btnRect, hoveredWorldPoint)
      const titleHovered = editable && !hovered && isHovered(header.rect, hoveredWorldPoint)
      if (hovered) {
        drawCrispRect(ctx, btnRect, {
          fill: tokens.hover,
          stroke: tokens.borderStrong,
        })
      }

      // Crisp 12×10 sheet/table icon centered in the 22×22 button.
      const iconW = 12
      const iconH = 10
      const ix = Math.round(btnRect.x + (btnSize - iconW) / 2) + 0.5
      const iy = Math.round(btnRect.y + (btnSize - iconH) / 2) + 0.5
      ctx.strokeStyle = hovered ? tokens.foreground : tokens.muted
      ctx.lineWidth = 1.2
      ctx.strokeRect(ix, iy, iconW - 1, iconH - 1)
      ctx.beginPath()
      // Header row divider
      ctx.moveTo(ix, iy + 3)
      ctx.lineTo(ix + iconW - 1, iy + 3)
      // Column divider
      ctx.moveTo(ix + 4, iy + 3)
      ctx.lineTo(ix + 4, iy + iconH - 1)
      ctx.stroke()

      if (hovered) {
        const tipText = 'Unfold Sheet'
        ctx.font = `500 10px ${tokens.fontFamily}`
        const tipW = Math.ceil(ctx.measureText(tipText).width) + 10
        const tipH = 18
        const tipRect: Rect = {
          x: btnRect.x + btnSize - tipW,
          y: btnRect.y - tipH - 4,
          width: tipW,
          height: tipH,
        }
        drawCrispRect(ctx, tipRect, {
          fill: tokens.surface,
          stroke: tokens.borderStrong,
        })
        ctx.fillStyle = tokens.foreground
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(tipText, tipRect.x + tipRect.width / 2, tipRect.y + tipRect.height / 2 + 0.5)
      }

      hits?.addWorld({
        kind: 'sheet-toggle',
        entityType: header.entityType,
        rect: btnRect,
      })

      // Left title: 6×6 square accent dot + uppercase muted type + tabular count.
      let cursorX = header.rect.x
      if (accent) {
        ctx.fillStyle = accent
        ctx.fillRect(cursorX, Math.round(centerY - 3), 6, 6)
        cursorX += 12
      }
      const countText = String(header.count)
      ctx.font = `500 11px ${tokens.fontFamily}`
      const countW = Math.ceil(ctx.measureText(countText).width)
      const maxLabelW = Math.max(0, btnRect.x - cursorX - countW - 14)
      ctx.font = `600 11px ${tokens.fontFamily}`
      const labelText = truncateText(ctx, header.label.toUpperCase(), maxLabelW)
      ctx.fillStyle = titleHovered ? tokens.foreground : tokens.muted
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(labelText, cursorX, centerY + 0.5)

      const labelW = Math.ceil(ctx.measureText(labelText).width)
      ctx.font = `400 11px ${tokens.fontFamily}`
      ctx.fillStyle = titleHovered ? tokens.muted : tokens.borderStrong
      ctx.fillText(countText, cursorX + labelW + 6, centerY + 0.5)
      ctx.restore()
      drawGroupBands(ctx, header, tokens)
      continue
    }

    // Unfolded Live Spreadsheet Column
    const topBarH = 32
    const topBarRect: Rect = {
      x: header.rect.x,
      y: header.rect.y - topBarH,
      width: header.rect.width,
      height: topBarH,
    }

    // Top Action Bar: TYPE · COUNT + [+ Rollup] [Group] [Align] [Filter] [Collapse]
    drawCrispRect(ctx, topBarRect, {
      fill: tokens.background,
      stroke: tokens.border,
    })
    if (accent) {
      ctx.save()
      ctx.fillStyle = accent
      ctx.fillRect(topBarRect.x + 10, Math.round(topBarRect.y + topBarRect.height / 2 - 3), 6, 6)
      ctx.restore()
    }

    ctx.save()
    ctx.font = `500 11px ${tokens.fontFamily}`
    ctx.textBaseline = 'middle'

    const actions: {
      label: string
      active?: boolean
      hit: { kind: 'sheet-toggle' } | { kind: 'sheet-action'; action: 'rollup' | 'group' | 'align' | 'filter' }
    }[] = [
      { label: '+ Rollup', hit: { kind: 'sheet-action', action: 'rollup' } },
      {
        label: 'Group',
        active: Boolean(sheetGroupBy?.has(header.entityType)),
        hit: { kind: 'sheet-action', action: 'group' },
      },
      {
        label: 'Align',
        active: isEntityFlagActive(sheetAlignNeighbors, header.entityType),
        hit: { kind: 'sheet-action', action: 'align' },
      },
      {
        label: 'Filter',
        active: isEntityFlagActive(sheetFilterActive, header.entityType),
        hit: { kind: 'sheet-action', action: 'filter' },
      },
      { label: 'Collapse', hit: { kind: 'sheet-toggle' } },
    ]

    if (scene.editableHeaders) {
      // Home tables keep their type editor and a shortcut to the saved sheet.
      actions.length = 0
      actions.push({ label: 'Open Table', hit: { kind: 'sheet-toggle' } })
      hits?.addWorld({ kind: 'edit-entity-type', entityType: header.entityType, rect: topBarRect })
    }

    let rightCursor = topBarRect.x + topBarRect.width - 6
    const btnH = 22
    const btnY = topBarRect.y + Math.round((topBarRect.height - btnH) / 2)

    for (let i = actions.length - 1; i >= 0; i -= 1) {
      const item = actions[i]
      const btnW = Math.ceil(ctx.measureText(item.label).width) + 12
      const btnRect: Rect = {
        x: rightCursor - btnW,
        y: btnY,
        width: btnW,
        height: btnH,
      }
      if (btnRect.x < topBarRect.x + 96) break

      const hovered = isHovered(btnRect, hoveredWorldPoint)
      drawCrispRect(ctx, btnRect, {
        fill: item.active ? tokens.foreground : hovered ? tokens.hover : tokens.surface,
        stroke: item.active ? tokens.foreground : hovered ? tokens.foreground : tokens.border,
      })
      ctx.fillStyle = item.active ? tokens.background : hovered ? tokens.foreground : tokens.muted
      ctx.textAlign = 'center'
      ctx.fillText(item.label, btnRect.x + btnRect.width / 2, btnRect.y + btnRect.height / 2 + 0.5)

      hits?.addWorld({ ...item.hit, entityType: header.entityType, rect: btnRect })
      rightCursor = btnRect.x - 4
    }

    const titleX = topBarRect.x + (accent ? 22 : 10)
    const maxTitleW = Math.max(0, rightCursor - titleX - 8)
    ctx.fillStyle = tokens.foreground
    ctx.textAlign = 'left'
    ctx.fillText(
      truncateText(ctx, `${header.label.toUpperCase()} · ${header.count}`, maxTitleW),
      titleX,
      topBarRect.y + topBarRect.height / 2 + 0.5,
    )
    ctx.restore()

    drawTable(ctx, header.rect, header, tokens, hoveredWorldPoint, sheetSortBy?.get(header.entityType), hits)
    drawGroupBands(ctx, header, tokens)
  }
}

function drawTable(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  table: SheetColumnHeader | GroupContainer,
  tokens: ChromeTokens,
  pointer?: Point | null,
  sort?: GroupSort | null,
  hits?: HitRegistry,
) {
  const { columns = [], footerRect, footerCells = [] } = table
  const grouped = 'id' in table
  const font = `500 ${grouped ? 10 : 11}px ${tokens.fontFamily}`
  const padding = grouped ? 14 : 16
  const divider = (x: number, row: Rect) => {
    ctx.strokeStyle = tokens.border
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, row.y)
    ctx.lineTo(x, row.y + row.height)
    ctx.stroke()
  }

  ctx.save()
  if (footerRect) {
    const y = rect.y + rect.height
    if (footerRect.y > y) {
      const body = { ...rect, y, height: footerRect.y - y }
      drawCrispRect(ctx, body, { fill: tokens.background, stroke: tokens.border })
      for (let i = 1; i < columns.length; i++) divider(columns[i].x, body)
    }
  }

  drawCrispRect(ctx, rect, { fill: tokens.surface, stroke: tokens.border })
  ctx.font = font
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  for (const [i, col] of columns.entries()) {
    const { x, width, key, isRollup, rollupId } = col
    const cell = { ...rect, x, width }
    const hovered = isHovered(cell, pointer)
    const sorted = sort?.key === key
    if (hovered) drawCrispRect(ctx, cell, { fill: tokens.hover })
    if (i) divider(x, rect)
    const arrow = sorted ? (sort.dir === 'asc' ? ' ↑' : ' ↓') : ''
    const label = (isRollup ? 'Σ ' : '') + col.label.toUpperCase() + arrow
    ctx.fillStyle = sorted || hovered ? tokens.foreground : tokens.muted
    ctx.fillText(truncateText(ctx, label, width - padding), x + 8, rect.y + rect.height / 2 + 0.5)
    const target = { key, isRollup, rollupId, rect: cell }
    hits?.addWorld(
      grouped
        ? { ...target, kind: 'group-sort', groupId: table.id, entityType: table.entityType }
        : { ...target, kind: 'sheet-sort', entityType: table.entityType },
    )
  }

  if (footerRect) {
    drawCrispRect(ctx, footerRect, { fill: tokens.surface, stroke: tokens.borderStrong })
    for (const [i, cell] of footerCells.entries()) {
      if (i) divider(cell.x, footerRect)
      const left = cell.key === '__label'
      ctx.fillStyle = left ? tokens.muted : tokens.foreground
      ctx.textAlign = left ? 'left' : 'right'
      const x = left ? cell.x + 8 : cell.x + cell.width - 8
      ctx.fillText(
        truncateText(ctx, cell.text, cell.width - padding),
        x,
        footerRect.y + footerRect.height / 2 + 0.5,
      )
    }
  }
  ctx.restore()
}

function drawMoreDotsGlyph(ctx: CanvasRenderingContext2D, rect: Rect, color: string) {
  ctx.save()
  ctx.fillStyle = color
  const cx = Math.round(rect.x + rect.width / 2)
  const cy = Math.round(rect.y + rect.height / 2)
  ctx.fillRect(cx - 5, cy - 1, 2, 2)
  ctx.fillRect(cx - 1, cy - 1, 2, 2)
  ctx.fillRect(cx + 3, cy - 1, 2, 2)
  ctx.restore()
}

function drawDragGrip(ctx: CanvasRenderingContext2D, x: number, centerY: number, color: string) {
  ctx.save()
  ctx.fillStyle = color
  for (let row = -1; row <= 1; row += 1) {
    const dy = Math.round(centerY + row * 4 - 1)
    ctx.fillRect(x, dy, 2, 2)
    ctx.fillRect(x + 4, dy, 2, 2)
  }
  ctx.restore()
}

function drawUnifiedGroupsChrome(
  ctx: CanvasRenderingContext2D,
  scene: WorldChromeScene,
  tokens: ChromeTokens,
  hits?: HitRegistry,
) {
  const rawGroups = scene.groups ?? []
  if (rawGroups.length === 0) return

  const activeDrag = scene.activeGroupDrag
  const groups = rawGroups.map((group) =>
    activeDrag && activeDrag.groupId === group.id
      ? translateGroup(group, activeDrag.delta.x, activeDrag.delta.y)
      : group,
  )

  // Chronological timeline ruler above timeline groups.
  if (scene.timelineMeta && groups.length > 0) {
    const minX = Math.min(...groups.map((g) => g.rect.x))
    const maxX = Math.max(...groups.map((g) => g.rect.x + g.rect.width))
    const topY = Math.min(...groups.map((g) => g.rect.y))
    const rulerY = topY - 22

    ctx.save()
    ctx.strokeStyle = tokens.borderStrong
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(minX, rulerY)
    ctx.lineTo(maxX, rulerY)
    for (let i = 0; i < groups.length; i += 1) {
      const cx = groups[i].rect.x + groups[i].rect.width / 2
      ctx.moveTo(cx, rulerY - 5)
      ctx.lineTo(cx, rulerY + 5)
      if (i < groups.length - 1) {
        const nextCx = groups[i + 1].rect.x + groups[i + 1].rect.width / 2
        for (let step = 1; step <= 3; step += 1) {
          const mx = cx + ((nextCx - cx) * step) / 4
          ctx.moveTo(mx, rulerY - 2.5)
          ctx.lineTo(mx, rulerY + 2.5)
        }
      }
    }
    ctx.stroke()

    ctx.font = `500 10px ${tokens.fontFamily}`
    ctx.fillStyle = tokens.muted
    ctx.textAlign = 'left'
    ctx.textBaseline = 'bottom'
    ctx.fillText(`TIMELINE · ${scene.timelineMeta.propertyKey.toUpperCase()}`, minX, rulerY - 8)
    ctx.restore()
  }

  // Optional 2D Card-Grid row header strip along the left edge.
  if (scene.cardGridMeta) {
    const meta = scene.cardGridMeta
    const cornerRect: Rect = {
      x: meta.rowHeaderX,
      y: meta.gridRect.y - GROUP_HEADER_H,
      width: meta.rowHeaderWidth,
      height: GROUP_HEADER_H,
    }
    drawGridTotal(ctx, tokens, cornerRect, meta.grandTotalText ?? meta.rowKey.toUpperCase(), 10)

    for (const row of meta.rows) {
      const rowRect: Rect = {
        x: meta.rowHeaderX,
        y: row.y,
        width: meta.rowHeaderWidth,
        height: row.height,
      }
      drawCrispRect(ctx, rowRect, {
        fill: tokens.surface,
        stroke: tokens.border,
      })
      ctx.save()
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.font = `600 11px ${tokens.fontFamily}`
      ctx.fillStyle = tokens.foreground
      const centerY = rowRect.y + rowRect.height / 2
      if (row.totalText) {
        ctx.fillText(truncateText(ctx, row.label.toUpperCase(), rowRect.width - 16), rowRect.x + 10, centerY - 7)
        ctx.font = `400 11px ${tokens.fontFamily}`
        ctx.fillStyle = tokens.muted
        ctx.fillText(truncateText(ctx, row.totalText, rowRect.width - 16), rowRect.x + 10, centerY + 8)
      } else {
        ctx.fillText(truncateText(ctx, row.label.toUpperCase(), rowRect.width - 16), rowRect.x + 10, centerY + 0.5)
      }
      ctx.restore()
    }
  }

  for (const group of groups) {
    const isDragged = activeDrag?.groupId === group.id
    drawUnifiedGroupContainer(ctx, group, scene, tokens, hits, isDragged, false)
  }
}

function drawUnifiedGroupContainer(
  ctx: CanvasRenderingContext2D,
  group: GroupContainer,
  scene: WorldChromeScene,
  tokens: ChromeTokens,
  hits: HitRegistry | undefined,
  isDragged: boolean,
  isNested: boolean,
) {
  const { hoveredWorldPoint, groupDropPreview, soloGroupId } = scene
  const isDropTarget = groupDropPreview?.targetGroupId === group.id
  const isSoloed = !isNested && soloGroupId === group.id
  const isDimmed = !isNested && Boolean(soloGroupId && soloGroupId !== group.id)

  ctx.save()
  if (isDimmed) ctx.globalAlpha = 0.25

  // 1. Outer 0px monochrome container frame
  drawCrispRect(ctx, group.rect, {
    fill: isDropTarget ? tokens.hover : isNested ? tokens.background : tokens.surface,
    stroke: isDropTarget || isDragged || isSoloed ? tokens.foreground : tokens.border,
  })

  // 2. Crisp header bar
  const { headerRect } = group
  const headerHovered = isHovered(headerRect, hoveredWorldPoint)
  drawCrispRect(ctx, headerRect, {
    fill: isDropTarget ? tokens.hover : isNested ? tokens.hover : isDragged ? tokens.hover : tokens.surface,
    stroke: isDropTarget || isDragged || isSoloed ? tokens.foreground : tokens.border,
  })

  // Register draggable header handle FIRST so buttons registered later win clicks.
  if (group.draggable) {
    hits?.addWorld({
      kind: 'group-drag',
      groupId: group.id,
      rect: headerRect,
    })
  }

  const centerY = headerRect.y + headerRect.height / 2
  let leftX = headerRect.x + GROUP_PAD
  let rightX = headerRect.x + headerRect.width - GROUP_PAD

  // Right-side controls: compact `⋯` More menu button (dots aligned to GROUP_PAD,
  // 20×20 hover frame inset 7px symmetrically on top/right/bottom) + `Tidy` when dirty.
  if (group.supportsItemStyle) {
    const btnSize = 20
    const btnInset = Math.round((headerRect.height - btnSize) / 2)
    const btnRect: Rect = {
      x: headerRect.x + headerRect.width - btnInset - btnSize,
      y: headerRect.y + btnInset,
      width: btnSize,
      height: btnSize,
    }
    if (btnRect.x > leftX + 48) {
      const hovered = isHovered(btnRect, hoveredWorldPoint)
      if (hovered) {
        drawCrispRect(ctx, btnRect, {
          fill: tokens.hover,
          stroke: tokens.borderStrong,
        })
      }
      drawMoreDotsGlyph(ctx, btnRect, hovered ? tokens.foreground : tokens.muted)
      hits?.addWorld({
        kind: 'group-menu',
        groupId: group.id,
        rect: btnRect,
      })
      rightX = btnRect.x - 6
    }
  }

  // `Tidy` button when moved or manually arranged inside Free mode
  if (group.isDirty) {
    ctx.save()
    ctx.font = `500 10px ${tokens.fontFamily}`
    const tidyLabel = 'Tidy'
    const btnW = Math.ceil(ctx.measureText(tidyLabel).width) + 10
    const btnH = 18
    const btnRect: Rect = {
      x: rightX - btnW,
      y: Math.round(centerY - btnH / 2),
      width: btnW,
      height: btnH,
    }
    if (btnRect.x > leftX + 64) {
      const hovered = isHovered(btnRect, hoveredWorldPoint)
      drawCrispRect(ctx, btnRect, {
        fill: hovered ? tokens.hover : tokens.background,
        stroke: hovered ? tokens.foreground : tokens.borderStrong,
      })
      ctx.fillStyle = hovered ? tokens.foreground : tokens.muted
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(tidyLabel, btnRect.x + btnRect.width / 2, btnRect.y + btnRect.height / 2 + 0.5)
      hits?.addWorld({
        kind: 'group-tidy',
        groupId: group.id,
        rect: btnRect,
      })
      rightX = btnRect.x - 5
    }
    ctx.restore()
  }

  // Left side: drag grip (`⋮⋮`, 6px wide + 10px gap) + optional entity accent + `LABEL · COUNT · OPTIONAL SUMMARY`
  if (group.draggable) {
    drawDragGrip(ctx, leftX, centerY, headerHovered || isDragged ? tokens.foreground : tokens.muted)
    leftX += 16
  }

  const typeConfig = group.entityType
    ? getEntityTypeConfig(scene.document?.entityTypes, group.entityType)
    : undefined
  const accent =
    !isNested && group.kind === 'entity-type' && typeConfig && typeConfig.colorMode !== 'none'
      ? tokens.nodeColor(typeConfig.color)
      : undefined

  if (accent) {
    ctx.fillStyle = accent
    ctx.fillRect(leftX, Math.round(centerY - 3), 6, 6)
    leftX += 14
  }

  // Counterfactual numeric delta when dragging a node into or out of this group
  const hasDelta =
    groupDropPreview?.deltaValue !== undefined &&
    Number.isFinite(groupDropPreview.deltaValue) &&
    groupDropPreview.deltaValue !== 0
  const isSourceOfDrop = Boolean(
    groupDropPreview &&
    groupDropPreview.targetGroupId &&
    groupDropPreview.targetGroupId !== group.id &&
    group.nodeIds.includes(groupDropPreview.nodeId),
  )

  if (hasDelta && (isDropTarget || isSourceOfDrop)) {
    const signedDelta = isDropTarget
      ? Math.abs(groupDropPreview!.deltaValue!)
      : -Math.abs(groupDropPreview!.deltaValue!)
    const deltaText = formatCompactDelta(signedDelta, groupDropPreview?.sampleRaw, true)
    ctx.save()
    ctx.font = `500 10px ${tokens.fontFamily}`
    ctx.fillStyle = isDropTarget ? tokens.foreground : tokens.danger
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillText(deltaText, rightX, centerY + 0.5)
    rightX -= Math.ceil(ctx.measureText(deltaText).width) + 6
    ctx.restore()
  }

  const maxTitleW = Math.max(0, rightX - leftX - 4)
  const titleParts = [group.label.toUpperCase(), String(group.count)]
  if (group.summary) titleParts.push(group.summary)
  const fullTitle = titleParts.join(' · ')

  ctx.save()
  ctx.font = `${isNested ? '600 10px' : '600 11px'} ${tokens.fontFamily}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const truncated = truncateText(ctx, fullTitle, maxTitleW)
  ctx.fillStyle = isNested ? tokens.muted : tokens.foreground
  ctx.fillText(truncated, leftX, centerY + 0.5)
  ctx.restore()

  // Entity-type groups in Graph view preserve clicking the label to edit the entity type.
  if (scene.editableHeaders && group.kind === 'entity-type' && group.entityType && typeConfig && maxTitleW > 16) {
    hits?.addWorld({
      kind: 'edit-entity-type',
      entityType: group.entityType,
      rect: {
        x: leftX,
        y: headerRect.y,
        width: Math.min(maxTitleW, rightX - leftX),
        height: headerRect.height,
      },
    })
  }

  // 3. Table column header strip & footer rail when itemStyle === 'table'
  if (group.itemStyle === 'table' && group.tableHeaderRect && group.columns && group.columns.length > 0) {
    const activeSort =
      (group.entityType ? scene.sheetSortBy?.get(group.entityType) : undefined) ?? scene.activeGroupSort ?? null

    drawTable(ctx, group.tableHeaderRect, group, tokens, hoveredWorldPoint, activeSort, hits)
  }

  // 4. Recursively render nested Sub-Groups with the exact same grammar
  if (group.subGroups?.length) {
    for (const sub of group.subGroups) {
      drawUnifiedGroupContainer(ctx, sub, scene, tokens, hits, false, true)
    }
  }

  // 5. Crisp drop target preview badge (`Stage → Won`)
  if (isDropTarget && groupDropPreview?.previewLabel) {
    const badgeH = 26
    const badgeRect: Rect = {
      x: group.rect.x + GROUP_PAD,
      y: group.rect.y + group.rect.height - GROUP_PAD - badgeH,
      width: Math.max(64, group.rect.width - GROUP_PAD * 2),
      height: badgeH,
    }
    drawCrispRect(ctx, badgeRect, {
      fill: tokens.background,
      stroke: tokens.foreground,
      lineWidth: 1,
      dash: [4, 3],
    })
    ctx.save()
    ctx.font = `500 11px ${tokens.fontFamily}`
    ctx.fillStyle = tokens.foreground
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const text =
      hasDelta && groupDropPreview.deltaValue
        ? `${groupDropPreview.previewLabel} (${formatAggValue(
            groupDropPreview.deltaValue,
            groupDropPreview.sampleRaw,
          )})`
        : groupDropPreview.previewLabel
    ctx.fillText(
      truncateText(ctx, text, badgeRect.width - 12),
      badgeRect.x + badgeRect.width / 2,
      badgeRect.y + badgeRect.height / 2 + 0.5,
    )
    ctx.restore()
  }

  ctx.restore()
}

// ---------------------------------------------------------------------------
// 3. Spatial Gravity Lens
// ---------------------------------------------------------------------------

function drawGravityChrome(ctx: CanvasRenderingContext2D, geometry: GravityGeometry, tokens: ChromeTokens) {
  // 1px #454545 outer Focal Frame
  drawCrispRect(ctx, geometry.frameRect, {
    fill: tokens.surface,
    stroke: tokens.borderStrong,
  })

  // Concentric 1px dashed #242424 hop-ring borders
  for (const ring of geometry.ringRects) {
    drawCrispRect(ctx, ring.rect, {
      stroke: tokens.border,
      lineWidth: 1,
      dash: [4, 4],
    })

    const ringLabel = ring.hop === 0 ? 'MATCH' : `${ring.hop} HOP${ring.hop > 1 ? 'S' : ''}`
    ctx.save()
    ctx.font = `500 10px ${tokens.fontFamily}`
    const tagW = Math.ceil(ctx.measureText(ringLabel).width) + 10
    const tagRect: Rect = {
      x: ring.rect.x + 8,
      y: ring.rect.y - 8,
      width: tagW,
      height: 16,
    }
    drawCrispRect(ctx, tagRect, { fill: tokens.surface })
    ctx.fillStyle = tokens.muted
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(ringLabel, tagRect.x + tagRect.width / 2, tagRect.y + tagRect.height / 2 + 0.5)
    ctx.restore()
  }

  // Top-left header bar (`MATCH · N · ROLLUP`)
  const headerText = `${geometry.headerText.toUpperCase()}${
    geometry.rollupText ? ` · ${geometry.rollupText}` : ''
  }`
  ctx.save()
  ctx.font = `500 11px ${tokens.fontFamily}`
  const headerW = Math.min(geometry.frameRect.width, Math.ceil(ctx.measureText(headerText).width) + 20)
  const headerRect: Rect = {
    x: geometry.frameRect.x,
    y: geometry.frameRect.y,
    width: headerW,
    height: 24,
  }
  drawCrispRect(ctx, headerRect, {
    fill: tokens.surface,
    stroke: tokens.borderStrong,
  })
  ctx.fillStyle = tokens.foreground
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(
    truncateText(ctx, headerText, headerRect.width - 16),
    headerRect.x + 8,
    headerRect.y + headerRect.height / 2 + 0.5,
  )
  ctx.restore()
}

// ---------------------------------------------------------------------------
// 4. Compare Dock
// ---------------------------------------------------------------------------

function drawCompareChrome(ctx: CanvasRenderingContext2D, geometry: CompareGeometry, tokens: ChromeTokens) {
  // Top compared cards dock frame
  drawCrispRect(ctx, geometry.topRowRect, {
    fill: tokens.surface,
    stroke: tokens.borderStrong,
  })
  const diffCount = geometry.compareKeys.filter((k) => !k.allSame).length
  const topTitle = `COMPARE · ${geometry.compareIds.length}${diffCount > 0 ? ` · ${diffCount} DIFF` : ''}`
  drawSectionHeaderTag(ctx, geometry.topRowRect, topTitle, tokens, true)

  // Shared neighbors frame
  if (geometry.sharedRect) {
    drawCrispRect(ctx, geometry.sharedRect, {
      fill: tokens.surface,
      stroke: tokens.borderStrong,
    })
    drawSectionHeaderTag(ctx, geometry.sharedRect, 'SHARED NEIGHBORS', tokens, true)
  }

  // Unique neighbor stacks under compared cards
  for (const unique of geometry.uniqueRects) {
    drawCrispRect(ctx, unique.rect, {
      fill: tokens.surface,
      stroke: tokens.border,
    })
    const cleanName = unique.label.replace(/^Only\s+/i, '')
    drawSectionHeaderTag(ctx, unique.rect, `UNIQUE · ${cleanName.toUpperCase()}`, tokens, false)
  }
}

function drawSectionHeaderTag(
  ctx: CanvasRenderingContext2D,
  frame: Rect,
  text: string,
  tokens: ChromeTokens,
  emphasized: boolean,
) {
  const barRect: Rect = {
    x: frame.x,
    y: frame.y,
    width: frame.width,
    height: 22,
  }
  drawCrispRect(ctx, barRect, {
    fill: tokens.surface,
    stroke: emphasized ? tokens.borderStrong : tokens.border,
  })
  ctx.save()
  ctx.font = `600 10px ${tokens.fontFamily}`
  ctx.fillStyle = emphasized ? tokens.foreground : tokens.muted
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(truncateText(ctx, text, barRect.width - 16), barRect.x + 8, barRect.y + barRect.height / 2 + 0.5)
  ctx.restore()
}

// ---------------------------------------------------------------------------
// 5. Pivot Matrix (`card-grid` and zero-DOM `relation-matrix`)
// ---------------------------------------------------------------------------

function drawPivotChrome(
  ctx: CanvasRenderingContext2D,
  geometry: PivotGeometry,
  hoveredWorldPoint: Point | null | undefined,
  tokens: ChromeTokens,
  hits?: HitRegistry,
) {
  // Zero-DOM Relation Matrix
  let hoveredRowIdx = -1
  let hoveredColIdx = -1
  if (hoveredWorldPoint) {
    hoveredRowIdx = geometry.rows.findIndex(
      (r) => hoveredWorldPoint.y >= r.y && hoveredWorldPoint.y <= r.y + r.height,
    )
    hoveredColIdx = geometry.cols.findIndex(
      (c) => hoveredWorldPoint.x >= c.x && hoveredWorldPoint.x <= c.x + c.width,
    )
    if (hoveredRowIdx === -1 || hoveredColIdx === -1) {
      hoveredRowIdx = -1
      hoveredColIdx = -1
    }
  }

  // Subtle hover row/col crosshair guides across the matrix grid.
  if (hoveredRowIdx >= 0 && hoveredColIdx >= 0) {
    const hRow = geometry.rows[hoveredRowIdx]
    const hCol = geometry.cols[hoveredColIdx]
    drawCrispRect(
      ctx,
      {
        x: geometry.gridRect.x - 16,
        y: hRow.y,
        width: geometry.gridRect.width + 16,
        height: hRow.height,
      },
      { fill: tokens.hover },
    )
    drawCrispRect(
      ctx,
      {
        x: hCol.x,
        y: geometry.gridRect.y - 16,
        width: hCol.width,
        height: geometry.gridRect.height + 16,
      },
      { fill: tokens.hover },
    )
  }

  // Intersection cells
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let rIdx = 0; rIdx < geometry.rows.length; rIdx += 1) {
    const row = geometry.rows[rIdx]
    for (let cIdx = 0; cIdx < geometry.cols.length; cIdx += 1) {
      const col = geometry.cols[cIdx]
      const cellRect: Rect = {
        x: col.x,
        y: row.y,
        width: col.width,
        height: row.height,
      }
      const cell = geometry.cells.get(`${row.key}::${col.key}`)
      const isEmpty = !cell
      const isCellHovered = rIdx === hoveredRowIdx && cIdx === hoveredColIdx

      hits?.addWorld({
        kind: 'pivot-cell',
        rowKey: row.key,
        colKey: col.key,
        ...(row.nodeId !== undefined ? { rowNodeId: row.nodeId } : {}),
        ...(col.nodeId !== undefined ? { colNodeId: col.nodeId } : {}),
        isEmpty,
        rect: cellRect,
      })

      if (isEmpty) {
        drawCrispRect(ctx, cellRect, {
          fill: isCellHovered ? tokens.hover : undefined,
          stroke: isCellHovered ? tokens.borderStrong : tokens.border,
        })
        if (isCellHovered) {
          ctx.font = `500 12px ${tokens.fontFamily}`
          ctx.fillStyle = tokens.muted
          ctx.fillText('+', cellRect.x + cellRect.width / 2, cellRect.y + cellRect.height / 2 + 0.5)
        }
        continue
      }

      if (cell.isMutating) {
        // Inverted foreground/background fill for WRITES / UPDATES
        drawCrispRect(ctx, cellRect, {
          fill: tokens.foreground,
          stroke: tokens.foreground,
        })
        ctx.font = `600 11px ${tokens.fontFamily}`
        ctx.fillStyle = tokens.background
      } else if (cell.isContrast) {
        // 1px dashed border for CONTRASTED_ON
        drawCrispRect(ctx, cellRect, {
          fill: isCellHovered ? tokens.hover : tokens.surface,
          stroke: isCellHovered ? tokens.foreground : tokens.borderStrong,
          lineWidth: 1,
          dash: [4, 3],
        })
        ctx.font = `500 11px ${tokens.fontFamily}`
        ctx.fillStyle = isCellHovered ? tokens.foreground : tokens.muted
      } else {
        // Bordered surface/border-strong for READS / EVALUATED_ON / $ARR
        drawCrispRect(ctx, cellRect, {
          fill: isCellHovered ? tokens.hover : tokens.surface,
          stroke: isCellHovered ? tokens.foreground : tokens.borderStrong,
        })
        ctx.font = `500 11px ${tokens.fontFamily}`
        ctx.fillStyle = tokens.foreground
      }

      ctx.fillText(
        truncateText(ctx, cell.label, cellRect.width - 12),
        cellRect.x + cellRect.width / 2,
        cellRect.y + cellRect.height / 2 + 0.5,
      )
    }
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
// 6. Path Ribbon
// ---------------------------------------------------------------------------

function drawRibbonChrome(
  ctx: CanvasRenderingContext2D,
  geometry: RibbonGeometry,
  scene: WorldChromeScene,
  getPosition: GetPosition,
  tokens: ChromeTokens,
  hits?: HitRegistry,
) {
  const { document, originPositions, heightOf, widthOf, hoveredWorldPoint } = scene
  const nodeById = document ? new Map(document.nodes.map((node) => [node.id, node])) : null

  // Origin silhouette rectangles where each node sat before the ribbon unrolled
  if (originPositions && originPositions.size > 0) {
    for (const nodeId of geometry.ribbonNodeIds) {
      const origin = originPositions.get(nodeId)
      if (!origin) continue
      const node = nodeById?.get(nodeId)
      const specSize = node ? getNodeSpec(node.type).size : { width: 220, height: 36 }
      const rect: Rect = {
        x: origin.x,
        y: origin.y,
        width: widthOf?.(nodeId) ?? specSize.width,
        height: heightOf?.(nodeId) ?? specSize.height,
      }
      drawCrispRect(ctx, rect, {
        stroke: tokens.border,
        lineWidth: 1,
        dash: [4, 4],
      })
    }
  }

  // Left-to-right HOP 0 .. HOP N column headers & vertical hairline dividers
  const cols = geometry.columns
  const headerH = 24
  const headerY = geometry.corridorTop - headerH - 8

  for (let i = 0; i < cols.length; i += 1) {
    const col = cols[i]
    const headerRect: Rect = {
      x: col.x,
      y: headerY,
      width: col.width,
      height: headerH,
    }
    drawCrispRect(ctx, headerRect, {
      fill: tokens.surface,
      stroke: tokens.border,
    })

    const title = `HOP ${col.hop}${
      col.label && !col.label.toUpperCase().startsWith('HOP ') ? ` · ${col.label.toUpperCase()}` : ''
    }`
    ctx.save()
    ctx.font = `500 10px ${tokens.fontFamily}`
    ctx.fillStyle = tokens.muted
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      truncateText(ctx, title, headerRect.width - 12),
      headerRect.x + headerRect.width / 2,
      headerRect.y + headerRect.height / 2 + 0.5,
    )
    ctx.restore()

    if (i < cols.length - 1) {
      const nextCol = cols[i + 1]
      const dividerX = (col.x + col.width + nextCol.x) / 2
      ctx.save()
      ctx.strokeStyle = tokens.border
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(dividerX, geometry.corridorTop)
      ctx.lineTo(dividerX, geometry.corridorBottom)
      ctx.stroke()
      ctx.restore()
    }
  }

  // Compact `+N` expand triggers on ribbon nodes with off-ribbon neighbors
  if (document && nodeById) {
    const offRibbonByNode = new Map<string, Set<string>>()
    for (const edge of document.edges) {
      const fromIn = geometry.ribbonNodeIds.has(edge.from.nodeId)
      const toIn = geometry.ribbonNodeIds.has(edge.to.nodeId)
      if (fromIn && !toIn) {
        let set = offRibbonByNode.get(edge.from.nodeId)
        if (!set) {
          set = new Set()
          offRibbonByNode.set(edge.from.nodeId, set)
        }
        set.add(edge.to.nodeId)
      } else if (toIn && !fromIn) {
        let set = offRibbonByNode.get(edge.to.nodeId)
        if (!set) {
          set = new Set()
          offRibbonByNode.set(edge.to.nodeId, set)
        }
        set.add(edge.from.nodeId)
      }
    }

    ctx.save()
    ctx.font = `500 10px ${tokens.fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    for (const [nodeId, neighbors] of offRibbonByNode) {
      if (neighbors.size === 0) continue
      const node = nodeById.get(nodeId)
      if (!node) continue
      const rect = getLiveNodeRect(node, getPosition, heightOf, widthOf)
      const label = `+${neighbors.size}`
      const btnW = Math.max(26, Math.ceil(ctx.measureText(label).width) + 10)
      const btnH = 18
      const btnRect: Rect = {
        x: rect.x + rect.width - btnW,
        y: rect.y + rect.height + 4,
        width: btnW,
        height: btnH,
      }
      const hovered = isHovered(btnRect, hoveredWorldPoint)
      drawCrispRect(ctx, btnRect, {
        fill: hovered ? tokens.hover : tokens.surface,
        stroke: hovered ? tokens.foreground : tokens.borderStrong,
      })
      ctx.fillStyle = tokens.foreground
      ctx.fillText(label, btnRect.x + btnRect.width / 2, btnRect.y + btnRect.height / 2 + 0.5)
      hits?.addWorld({
        kind: 'ribbon-expand',
        nodeId,
        rect: btnRect,
      })
    }
    ctx.restore()
  }
}

// ---------------------------------------------------------------------------
// 7. Hygiene Corral
// ---------------------------------------------------------------------------

function drawCorralChrome(
  ctx: CanvasRenderingContext2D,
  geometry: CorralGeometry,
  scene: WorldChromeScene,
  getPosition: GetPosition,
  tokens: ChromeTokens,
  hits?: HitRegistry,
) {
  const { document, heightOf, widthOf, hoveredWorldPoint } = scene

  // Left 1px dashed Staging Corral + target lane frames
  for (const zone of geometry.zones) {
    drawCrispRect(ctx, zone.rect, {
      fill: tokens.surface,
      stroke: zone.isCorral ? tokens.borderStrong : tokens.border,
      lineWidth: 1,
      dash: zone.isCorral ? [5, 4] : undefined,
    })

    const headerRect: Rect = {
      x: zone.rect.x,
      y: zone.rect.y,
      width: zone.rect.width,
      height: 34,
    }
    drawCrispRect(ctx, headerRect, {
      fill: tokens.surface,
      stroke: tokens.border,
    })

    ctx.save()
    ctx.font = `600 11px ${tokens.fontFamily}`
    ctx.fillStyle = zone.isCorral ? tokens.foreground : tokens.muted
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      truncateText(ctx, zone.label, headerRect.width - 16),
      headerRect.x + 10,
      headerRect.y + headerRect.height / 2 + 0.5,
    )
    ctx.restore()
  }

  // 1px dashed Suggested Rescue Wires (`SPONSORS?`, clickable via hits)
  if (!document || geometry.suggestedWires.length === 0) return

  const nodeById = new Map(document.nodes.map((node) => [node.id, node]))

  for (const wire of geometry.suggestedWires) {
    const fromNode = nodeById.get(wire.fromId)
    const toNode = nodeById.get(wire.toId)
    if (!fromNode || !toNode) continue

    const fromRect = getLiveNodeRect(fromNode, getPosition, heightOf, widthOf)
    const toRect = getLiveNodeRect(toNode, getPosition, heightOf, widthOf)

    const fromCenterX = fromRect.x + fromRect.width / 2
    const toCenterX = toRect.x + toRect.width / 2
    const leftToRight = fromCenterX <= toCenterX

    const start: Point = {
      x: leftToRight ? fromRect.x + fromRect.width : fromRect.x,
      y: fromRect.y + fromRect.height / 2,
    }
    const end: Point = {
      x: leftToRight ? toRect.x : toRect.x + toRect.width,
      y: toRect.y + toRect.height / 2,
    }
    const mid: Point = {
      x: (start.x + end.x) / 2,
      y: (start.y + end.y) / 2,
    }

    const label = `${wire.verb}?`
    ctx.save()
    ctx.font = `500 10px ${tokens.fontFamily}`
    const chipW = Math.ceil(ctx.measureText(label).width) + 12
    const chipH = 20
    const chipRect: Rect = {
      x: mid.x - chipW / 2,
      y: mid.y - chipH / 2,
      width: chipW,
      height: chipH,
    }
    const hovered = isHovered(chipRect, hoveredWorldPoint)

    // Dashed rescue line
    ctx.strokeStyle = hovered ? tokens.foreground : tokens.borderStrong
    ctx.lineWidth = 1
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(start.x, start.y)
    ctx.lineTo(end.x, end.y)
    ctx.stroke()

    // Open directional chevron at target end
    const dx = start.x - end.x
    const dy = start.y - end.y
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    const px = -uy
    const py = ux
    ctx.setLineDash([])
    ctx.beginPath()
    ctx.moveTo(end.x + ux * 6 + px * 3, end.y + uy * 6 + py * 3)
    ctx.lineTo(end.x, end.y)
    ctx.lineTo(end.x + ux * 6 - px * 3, end.y + uy * 6 - py * 3)
    ctx.stroke()

    // Clickable verb chip
    drawCrispRect(ctx, chipRect, {
      fill: hovered ? tokens.hover : tokens.surface,
      stroke: hovered ? tokens.foreground : tokens.borderStrong,
      lineWidth: 1,
      dash: hovered ? undefined : [3, 2],
    })
    ctx.fillStyle = tokens.foreground
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, chipRect.x + chipRect.width / 2, chipRect.y + chipRect.height / 2 + 0.5)
    ctx.restore()

    hits?.addWorld({
      kind: 'corral-rescue',
      fromId: wire.fromId,
      toId: wire.toId,
      verb: wire.verb,
      rect: chipRect,
    })
  }
}

// ---------------------------------------------------------------------------
// 8. Summon Footprints & Ghost Slot
// ---------------------------------------------------------------------------

function drawSummonFootprints(
  ctx: CanvasRenderingContext2D,
  footprints: readonly SummonFootprint[],
  tokens: ChromeTokens,
) {
  for (const fp of footprints) {
    // Dashed home footprint
    drawCrispRect(
      ctx,
      { x: fp.home.x, y: fp.home.y, width: fp.width, height: fp.height },
      { stroke: tokens.border, lineWidth: 1, dash: [4, 4] },
    )

    // Hairline return tether
    const homeCenter: Point = {
      x: fp.home.x + fp.width / 2,
      y: fp.home.y + fp.height / 2,
    }
    const currentCenter: Point = {
      x: fp.current.x + fp.width / 2,
      y: fp.current.y + fp.height / 2,
    }

    ctx.save()
    ctx.strokeStyle = tokens.borderStrong
    ctx.lineWidth = 1
    ctx.setLineDash([2, 3])
    ctx.beginPath()
    ctx.moveTo(homeCenter.x, homeCenter.y)
    ctx.lineTo(currentCenter.x, currentCenter.y)
    ctx.stroke()

    ctx.fillStyle = tokens.borderStrong
    ctx.fillRect(homeCenter.x - 1.5, homeCenter.y - 1.5, 3, 3)
    ctx.restore()
  }
}

function drawGhostSlot(ctx: CanvasRenderingContext2D, ghostSlot: GhostSlotPreview, tokens: ChromeTokens) {
  const rect: Rect = {
    x: ghostSlot.point.x,
    y: ghostSlot.point.y,
    width: 232,
    height: 52,
  }

  drawCrispRect(ctx, rect, {
    fill: tokens.surface,
    stroke: tokens.borderStrong,
    lineWidth: 1,
    dash: [4, 4],
  })

  const accent = tokens.nodeColor(ghostSlot.colorToken)
  if (accent) {
    ctx.save()
    ctx.fillStyle = accent
    ctx.fillRect(rect.x, rect.y, 3, rect.height)
    ctx.restore()
  }

  const textX = rect.x + (accent ? 12 : 10)
  const maxW = rect.width - (accent ? 20 : 18)

  ctx.save()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'

  // Top line: VERB · Label
  ctx.font = `500 12px ${tokens.fontFamily}`
  ctx.fillStyle = tokens.foreground
  const topText = ghostSlot.verb ? `${ghostSlot.verb} · ${ghostSlot.label}` : ghostSlot.label
  ctx.fillText(truncateText(ctx, topText, maxW), textX, rect.y + 18)

  // Bottom line: cycle hint
  ctx.font = `400 10px ${tokens.fontFamily}`
  ctx.fillStyle = tokens.muted
  ctx.fillText(truncateText(ctx, ghostSlot.cycleHint, maxW), textX, rect.y + 36)
  ctx.restore()
}
