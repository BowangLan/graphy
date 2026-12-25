import type { Rect } from '../../geometry'
import type { NodeColor } from '../../graph/model'

export type ChromeTokens = {
  background: string
  surface: string
  hover: string
  border: string
  borderStrong: string
  grid: string
  foreground: string
  muted: string
  danger: string
  fontFamily: string
  nodeColor: (color: NodeColor | string | undefined) => string | undefined
}

const DEFAULT_FONT = "'Geist Variable', ui-sans-serif, system-ui, sans-serif"

/** Reads Graphy's monochrome & node-* CSS custom properties directly from the canvas element. */
export function readChromeTokens(canvas: HTMLCanvasElement): ChromeTokens {
  const style = getComputedStyle(canvas)
  const token = (name: string, fallback: string) =>
    style.getPropertyValue(`--color-${name}`).trim() || fallback

  const nodeColorCache = new Map<string, string | undefined>()

  return {
    background: token('background', '#000000'),
    surface: token('surface', '#0a0a0a'),
    hover: token('hover', '#1a1a1a'),
    border: token('border', '#242424'),
    borderStrong: token('border-strong', '#454545'),
    grid: token('grid', '#2a2a2a'),
    foreground: token('foreground', '#ededed'),
    muted: token('muted', '#a1a1a1'),
    danger: token('danger', '#ff6166'),
    fontFamily: style.fontFamily || DEFAULT_FONT,
    nodeColor(color) {
      if (!color) return undefined
      const key = color.startsWith('node-') ? color : `node-${color}`
      if (nodeColorCache.has(key)) return nodeColorCache.get(key)
      const resolved = style.getPropertyValue(`--color-${key}`).trim() || undefined
      nodeColorCache.set(key, resolved)
      return resolved
    },
  }
}

/** Draws a crisp 0px-radius rectangle with optional fill, stroke, and dash pattern. */
export function drawCrispRect(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  options: {
    fill?: string
    stroke?: string
    lineWidth?: number
    dash?: readonly number[]
  },
) {
  ctx.save()
  if (options.fill) {
    ctx.fillStyle = options.fill
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
  }
  if (options.stroke) {
    ctx.strokeStyle = options.stroke
    ctx.lineWidth = options.lineWidth ?? 1
    if (options.dash && options.dash.length > 0) {
      ctx.setLineDash([...options.dash])
    } else {
      ctx.setLineDash([])
    }
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height)
  }
  ctx.restore()
}

/** Truncates text to fit within `maxWidth` in the active canvas font. */
export function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (maxWidth <= 0) return ''
  if (ctx.measureText(text).width <= maxWidth) return text
  const ellipsis = '…'
  const ellipsisW = ctx.measureText(ellipsis).width
  if (ellipsisW >= maxWidth) return ''

  let low = 0
  let high = text.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (ctx.measureText(text.slice(0, mid)).width + ellipsisW <= maxWidth) {
      low = mid
    } else {
      high = mid - 1
    }
  }
  return low > 0 ? `${text.slice(0, low)}${ellipsis}` : ''
}

/** Formats a compact delta value (e.g. `+$285K`, `-$285K`, `+$1.2M`) for live axis drag previews. */
export function formatCompactDelta(
  delta: number,
  sampleRaw?: string,
  forceSign = true,
): string {
  const abs = Math.abs(delta)
  const sign = delta < 0 ? '-' : forceSign ? '+' : ''
  const trimmed = sampleRaw?.trim() ?? ''
  const currencyMatch = /^([$€£¥])/.exec(trimmed)
  const prefix = currencyMatch ? currencyMatch[1] : ''
  const suffix = trimmed.endsWith('%')
    ? '%'
    : trimmed.endsWith('ms')
      ? 'ms'
      : trimmed.endsWith('/s')
        ? '/s'
        : ''

  if (abs >= 1e9) {
    const scaled = (abs / 1e9).toFixed(abs >= 1e10 ? 0 : 1).replace(/\.0$/, '')
    return `${sign}${prefix}${scaled}B${suffix}`
  }
  if (abs >= 1e6) {
    const scaled = (abs / 1e6).toFixed(abs >= 1e7 ? 0 : 1).replace(/\.0$/, '')
    return `${sign}${prefix}${scaled}M${suffix}`
  }
  if (abs >= 1e3) {
    const scaled = (abs / 1e3).toFixed(abs >= 1e4 ? 0 : 1).replace(/\.0$/, '')
    return `${sign}${prefix}${scaled}K${suffix}`
  }
  const num = Number.isInteger(abs) ? String(abs) : abs.toFixed(1)
  return `${sign}${prefix}${num}${suffix}`
}
