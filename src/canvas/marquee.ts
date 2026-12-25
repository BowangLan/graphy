import type { Rect } from '../geometry'

/** Draws the selection box in world coordinates, with a thin outline. */
export function drawMarquee(
  ctx: CanvasRenderingContext2D,
  box: Rect,
  zoom: number,
  color: string,
) {
  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.lineWidth = 1 / zoom
  ctx.globalAlpha = 0.06
  ctx.fillRect(box.x, box.y, box.width, box.height)
  ctx.globalAlpha = 0.5
  ctx.strokeRect(box.x, box.y, box.width, box.height)
}
