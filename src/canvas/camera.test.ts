import { expect, test } from 'vitest'
import {
  fitReadable,
  fitTo,
  MIN_ZOOM,
  screenToWorld,
  worldToScreen,
} from './camera'

const viewport = { width: 1000, height: 800 }

test('worldToScreen and screenToWorld are exact inverses', () => {
  const camera = { x: 120, y: -45, zoom: 1.5 }
  const world = { x: 300, y: -80 }
  const screen = worldToScreen(camera, world)
  expect(screen).toEqual({ x: 570, y: -165 })
  expect(screenToWorld(camera, screen)).toEqual(world)
})

test('fitTo zooms out to show a large rect, centered', () => {
  const camera = fitTo({ x: -2000, y: 0, width: 4000, height: 1000 }, viewport)
  expect(camera.zoom).toBeLessThan(0.25)
  expect(camera.x).toBeCloseTo(500)
  expect(500 * camera.zoom + camera.y).toBeCloseTo(400)
})

test('fitTo never zooms in past 100%, or out past the minimum', () => {
  const rect = { x: 0, y: 0, width: 10, height: 10 }
  expect(fitTo(rect, viewport).zoom).toBe(1)
  expect(fitTo({ ...rect, width: 1e6 }, viewport).zoom).toBe(MIN_ZOOM)
})

test('fitReadable clamps zoom to [0.6, 1], respects insets, and top-aligns tall groups', () => {
  const insets = { left: 192, top: 76, right: 48, bottom: 72 }
  // Tall group: would normally zoom way below 0.6, so fitReadable clamps to 0.6 and top-aligns.
  const tall = { x: 100, y: 50, width: 300, height: 2400 }
  const camTall = fitReadable(tall, viewport, { insets, minZoom: 0.6, maxZoom: 1 })
  expect(camTall.zoom).toBe(0.6)
  // Top edge of group lands right at insets.top
  expect(worldToScreen(camTall, { x: tall.x, y: tall.y }).y).toBeCloseTo(insets.top)

  // Compact group: stays at maxZoom (1) and centers within safe area.
  const small = { x: 0, y: 0, width: 260, height: 200 }
  const camSmall = fitReadable(small, viewport, { insets, minZoom: 0.6, maxZoom: 1 })
  expect(camSmall.zoom).toBe(1)
  const centerScreen = worldToScreen(camSmall, { x: 130, y: 100 })
  expect(centerScreen.x).toBeCloseTo(insets.left + (viewport.width - insets.left - insets.right) / 2)
  expect(centerScreen.y).toBeCloseTo(insets.top + (viewport.height - insets.top - insets.bottom) / 2)
})
