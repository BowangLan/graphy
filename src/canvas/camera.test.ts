import { expect, test } from 'vitest'
import { fitTo, MIN_ZOOM, screenToWorld, worldToScreen } from './camera'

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
