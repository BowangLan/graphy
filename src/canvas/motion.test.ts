import { expect, test } from 'vitest'
import { createItemMotion } from './motion'

const at = (x: number, y = 0, id = 'a') => ({ id, x, y })

test('an item eases from its old place to its new one', () => {
  const motion = createItemMotion()
  const item = at(100, 50)
  motion.update([at(0)], 0, 400)
  motion.update([item], 1000, 400)
  expect(motion.getPosition(item, 1000)).toEqual({ x: 0, y: 0 })
  const midway = motion.getPosition(item, 1200)
  expect(midway.x).toBeGreaterThan(50)
  expect(midway.x).toBeLessThan(100)
  expect(motion.isMoving(1399)).toBe(true)
  expect(motion.getPosition(item, 1400)).toBe(item)
  expect(motion.isMoving(1400)).toBe(false)
})

test('changing course midway continues from where the item is drawn', () => {
  const motion = createItemMotion()
  motion.update([at(0)], 0, 400)
  motion.update([at(100)], 0, 400)
  const { x } = motion.getPosition(at(100), 150)
  motion.update([at(-300)], 150, 400)
  expect(motion.getPosition(at(-300), 150).x).toBeCloseTo(x)
  expect(motion.getPosition(at(-300), 550).x).toBe(-300)
})

test('a duration of 0 moves an item straight away, even midway', () => {
  const motion = createItemMotion()
  motion.update([at(0)], 0, 400)
  motion.update([at(100)], 0, 400)
  motion.update([at(20)], 100, 0)
  expect(motion.getPosition(at(20), 100).x).toBe(20)
  expect(motion.isMoving(100)).toBe(false)
})

test('new, unmoved and removed items stay out of it', () => {
  const motion = createItemMotion()
  motion.update([at(0), at(5, 5, 'b')], 0, 400)
  motion.update([at(0), at(9, 9, 'c')], 0, 400)
  expect(motion.isMoving(0)).toBe(false)

  motion.update([at(50)], 0, 400)
  motion.update([], 100, 400)
  expect(motion.isMoving(100)).toBe(false)
})
