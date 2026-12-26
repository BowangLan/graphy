import type { Camera } from './camera'

export type GridStyle = 'dots' | 'lines' | 'none'

/** World units between grid points. One point is at the origin. */
export const GRID_SIZE = 24
export const snapToGrid = (value: number) =>
  Math.round(value / GRID_SIZE) * GRID_SIZE
const MIN_SPACING = 16

/** Draws in screen coordinates, so points and lines stay thin at any zoom. */
export function drawGrid(
  ctx: CanvasRenderingContext2D,
  style: GridStyle,
  camera: Camera,
  width: number,
  height: number,
  color: string,
) {
  if (style === 'none') return

  // Drop every other point as you zoom out, so the grid never gets dense.
  let spacing = GRID_SIZE * camera.zoom
  while (spacing < MIN_SPACING) spacing *= 2

  const offset = (value: number) => ((value % spacing) + spacing) % spacing
  ctx.save()
  ctx.beginPath()
  if (style === 'dots') {
    for (let x = offset(camera.x); x < width; x += spacing) {
      for (let y = offset(camera.y); y < height; y += spacing) {
        ctx.rect(x - 0.75, y - 0.75, 1.5, 1.5)
      }
    }
  } else {
    // Lines cover far more pixels than dots, so tone them down.
    ctx.globalAlpha = 0.6
    for (let x = offset(camera.x); x < width; x += spacing) {
      ctx.rect(x - 0.5, 0, 1, height)
    }
    for (let y = offset(camera.y); y < height; y += spacing) {
      ctx.rect(0, y - 0.5, width, 1)
    }
  }
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
}
