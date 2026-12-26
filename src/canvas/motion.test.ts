import { expect, test } from 'vitest'
import { createCanvasMotion, SPRING_PRESETS } from './motion'

const at = (x: number, y = 0, id = 'a') => ({ id, x, y })

function stepUntilRest(
  motion: ReturnType<typeof createCanvasMotion>,
  startMs: number,
  stepMs = 16,
  maxSteps = 300,
) {
  let now = startMs
  let lastCamera = null
  for (let i = 0; i < maxSteps; i++) {
    now += stepMs
    const result = motion.step(now)
    if (result.camera) lastCamera = result.camera
    if (!result.isMoving) return { now, steps: i + 1, lastCamera }
  }
  throw new Error('Motion did not settle')
}

test('an item springs from its old place to its new one and settles', () => {
  const motion = createCanvasMotion()
  const item = at(100, 50)
  motion.syncItems([at(0)], SPRING_PRESETS.layout, 0)
  motion.syncItems([item], SPRING_PRESETS.layout, 1000)

  expect(motion.getPosition(item)).toEqual({ x: 0, y: 0 })
  expect(motion.isMoving()).toBe(true)

  motion.step(1060)
  const midway = motion.getPosition(item)
  expect(midway.x).toBeGreaterThan(0)
  expect(midway.x).toBeLessThan(100)
  expect(midway.y).toBeGreaterThan(0)
  expect(midway.y).toBeLessThan(50)

  stepUntilRest(motion, 1060)
  expect(motion.getPosition(item)).toBe(item)
  expect(motion.isMoving()).toBe(false)
})

test('changing course midway continues smoothly from where the item is drawn', () => {
  const motion = createCanvasMotion()
  motion.syncItems([at(0)], SPRING_PRESETS.layout, 0)
  motion.syncItems([at(200)], SPRING_PRESETS.layout, 0)

  // Step partway toward 200 so the item has positive velocity.
  motion.step(64)
  motion.step(128)
  const mid = motion.getPosition(at(200)).x
  expect(mid).toBeGreaterThan(0)
  expect(mid).toBeLessThan(200)

  // Retarget to -300: position stays continuous at the moment of retargeting.
  const target = at(-300)
  motion.syncItems([target], SPRING_PRESETS.layout, 128)
  expect(motion.getPosition(target).x).toBeCloseTo(mid)

  // Momentum carries it briefly forward before reversing toward -300.
  motion.step(134)
  expect(motion.getPosition(target).x).toBeGreaterThan(mid)

  stepUntilRest(motion, 134)
  expect(motion.getPosition(target)).toBe(target)
})

test('null spring config snaps an item straight away, even midway', () => {
  const motion = createCanvasMotion()
  motion.syncItems([at(0)], SPRING_PRESETS.layout, 0)
  motion.syncItems([at(100)], SPRING_PRESETS.layout, 0)
  motion.step(50)
  expect(motion.isMoving()).toBe(true)

  const snapped = at(20)
  motion.syncItems([snapped], null, 100)
  expect(motion.getPosition(snapped)).toBe(snapped)
  expect(motion.isMoving()).toBe(false)
})

test('new, unmoved and removed items stay out of motion', () => {
  const motion = createCanvasMotion()
  motion.syncItems([at(0), at(5, 5, 'b')], SPRING_PRESETS.layout, 0)
  motion.syncItems([at(0), at(9, 9, 'c')], SPRING_PRESETS.layout, 0)
  expect(motion.isMoving()).toBe(false)

  motion.syncItems([at(50)], SPRING_PRESETS.layout, 0)
  motion.syncItems([], SPRING_PRESETS.layout, 50)
  expect(motion.isMoving()).toBe(false)
})

test('camera and items spring in lockstep and stop cleanly when cancelled', () => {
  const motion = createCanvasMotion()
  const item = at(200, 100)
  motion.syncItems([at(0, 0)], SPRING_PRESETS.layout, 0)
  motion.syncItems([item], SPRING_PRESETS.layout, 100)
  motion.setCameraTarget(
    { x: 0, y: 0, zoom: 1 },
    { x: 400, y: -200, zoom: 0.5 },
    SPRING_PRESETS.camera,
    100,
  )

  const first = motion.step(148)
  expect(first.isMoving).toBe(true)
  expect(first.camera).not.toBeNull()
  expect(first.camera!.x).toBeGreaterThan(0)
  expect(first.camera!.x).toBeLessThan(400)
  expect(first.camera!.zoom).toBeLessThan(1)
  expect(first.camera!.zoom).toBeGreaterThan(0.5)

  // Cancelling camera stops camera updates while items keep moving.
  motion.stopCamera()
  const afterStop = motion.step(164)
  expect(afterStop.camera).toBeNull()
  expect(afterStop.isMoving).toBe(true)

  // Restarting camera settles at exact target.
  const targetCamera = { x: 120, y: 80, zoom: 0.75 }
  motion.setCameraTarget(
    { x: 0, y: 0, zoom: 1 },
    targetCamera,
    SPRING_PRESETS.camera,
    164,
  )
  const { lastCamera } = stepUntilRest(motion, 164)
  expect(lastCamera).toEqual(targetCamera)
  expect(motion.isMoving()).toBe(false)
})

test('setOverrides springs an item to its override and back to its real place on clear', () => {
  const motion = createCanvasMotion()
  const item = at(1200, 300)
  motion.syncItems([item], SPRING_PRESETS.layout, 0)

  const slot = { x: 220, y: 100 }
  motion.setOverrides(new Map([['a', slot]]), SPRING_PRESETS.layout, 1000)

  expect(motion.isMoving()).toBe(true)
  expect(motion.getPosition(item)).toEqual({ x: 1200, y: 300 })

  motion.step(1060)
  const midway = motion.getPosition(item)
  expect(midway.x).toBeLessThan(1200)
  expect(midway.x).toBeGreaterThan(220)
  expect(midway.y).toBeLessThan(300)
  expect(midway.y).toBeGreaterThan(100)

  const { now: settledAt } = stepUntilRest(motion, 1060)
  expect(motion.isMoving()).toBe(false)
  expect(motion.getPosition(item)).toEqual(slot)

  // Real coordinate updates while overridden are stored without disturbing the override.
  const updatedReal = at(1400, 450)
  motion.syncItems([updatedReal], SPRING_PRESETS.layout, settledAt + 16)
  expect(motion.isMoving()).toBe(false)
  expect(motion.getPosition(updatedReal)).toEqual(slot)

  // Clearing overrides springs smoothly back to the latest real coordinate.
  motion.setOverrides(null, SPRING_PRESETS.layout, settledAt + 32)
  expect(motion.isMoving()).toBe(true)
  expect(motion.getPosition(updatedReal)).toEqual(slot)

  motion.step(settledAt + 92)
  const returning = motion.getPosition(updatedReal)
  expect(returning.x).toBeGreaterThan(220)
  expect(returning.x).toBeLessThan(1400)
  expect(returning.y).toBeGreaterThan(100)
  expect(returning.y).toBeLessThan(450)

  stepUntilRest(motion, settledAt + 92)
  expect(motion.isMoving()).toBe(false)
  expect(motion.getPosition(updatedReal)).toBe(updatedReal)
})

test('setOverrides preserves velocity when retargeting or clearing mid-flight', () => {
  const motion = createCanvasMotion()
  const item = at(1200, 300)
  motion.syncItems([item], SPRING_PRESETS.layout, 0)

  // Summon toward x = 220 so item gains strong negative x velocity.
  motion.setOverrides(
    new Map([['a', { x: 220, y: 100 }]]),
    SPRING_PRESETS.layout,
    0,
  )
  motion.step(64)
  motion.step(128)
  const mid = motion.getPosition(item)
  expect(mid.x).toBeLessThan(1200)
  expect(mid.x).toBeGreaterThan(220)

  // Clear overrides mid-flight: position stays continuous at the moment of retargeting.
  motion.setOverrides(null, SPRING_PRESETS.layout, 128)
  expect(motion.getPosition(item).x).toBeCloseTo(mid.x)
  expect(motion.getPosition(item).y).toBeCloseTo(mid.y)

  // Negative momentum carries it briefly further toward 220 before reversing back to 1200.
  motion.step(134)
  expect(motion.getPosition(item).x).toBeLessThan(mid.x)

  stepUntilRest(motion, 134)
  expect(motion.getPosition(item)).toBe(item)
  expect(motion.isMoving()).toBe(false)
})

test('setOverrides with null config snaps immediately', () => {
  const motion = createCanvasMotion()
  const item = at(1200, 300)
  motion.syncItems([item], SPRING_PRESETS.layout, 0)

  const slot = { x: 220, y: 100 }
  motion.setOverrides(new Map([['a', slot]]), null, 100)
  expect(motion.isMoving()).toBe(false)
  expect(motion.getPosition(item)).toEqual(slot)

  motion.setOverrides(null, null, 200)
  expect(motion.isMoving()).toBe(false)
  expect(motion.getPosition(item)).toBe(item)
})

test('setDragOverrides follows the pointer at once and springs back on release', () => {
  const motion = createCanvasMotion()
  const item = at(100)
  motion.syncItems([at(0), at(0, 0, 'b')], SPRING_PRESETS.layout, 0)
  // Pick it up while it's still gliding.
  motion.syncItems([item, at(0, 0, 'b')], SPRING_PRESETS.layout, 0)
  motion.step(50)
  for (const x of [40, 90, 100, 250]) {
    motion.setDragOverrides(new Map([['a', { x, y: 7 }]]), null, SPRING_PRESETS.layout, 60)
    expect(motion.getPosition(item)).toEqual({ x, y: 7 })
    expect(motion.isMoving()).toBe(false)
  }

  // A layout change mid-drag moves the others, not the dragged item.
  const next = [at(-300), at(80, 0, 'b')]
  motion.syncItems(next, SPRING_PRESETS.layout, 70)
  motion.step(130)
  expect(motion.getPosition(next[0])).toEqual({ x: 250, y: 7 })
  expect(motion.getPosition(next[1]).x).toBeGreaterThan(0)

  motion.setDragOverrides(null, null, SPRING_PRESETS.layout, 130)
  expect(motion.getPosition(next[0])).toEqual({ x: 250, y: 7 })
  motion.step(190)
  expect(motion.getPosition(next[0]).x).toBeLessThan(250)
  stepUntilRest(motion, 190)
  expect(motion.getPosition(next[0])).toBe(next[0])
})

test('a dragged item goes back to its override, not its real place', () => {
  const motion = createCanvasMotion()
  const item = at(1000)
  motion.syncItems([item], null, 0)
  motion.setOverrides(new Map([['a', { x: 200, y: 0 }]]), null, 0)
  motion.setDragOverrides(new Map([['a', { x: 500, y: 0 }]]), null, null, 0)
  expect(motion.getPosition(item)).toEqual({ x: 500, y: 0 })
  motion.setDragOverrides(null, null, null, 0)
  expect(motion.getPosition(item)).toEqual({ x: 200, y: 0 })
})
