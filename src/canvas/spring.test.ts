import { expect, test } from 'vitest'
import { SPRING_PRESETS, stepSpring, type SpringConfig } from './spring'

const configs: [string, SpringConfig][] = [
  ['underdamped', { stiffness: 200, damping: 14, mass: 1 }],
  ['critically damped', { stiffness: 200, damping: Math.sqrt(800), mass: 1 }],
  ['overdamped', { stiffness: 200, damping: 40, mass: 1 }],
  ['layout preset', SPRING_PRESETS.layout],
  ['dragSnap preset', SPRING_PRESETS.dragSnap],
]

test.each(configs)('%s spring converges and settles at target', (_, config) => {
  const state = { value: 0, velocity: 0 }
  let settled = false
  for (let i = 0; i < 300; i++) {
    settled = stepSpring(state, 100, 1 / 60, config)
    if (settled) break
  }
  expect(settled).toBe(true)
  expect(state.value).toBe(100)
  expect(state.velocity).toBe(0)
})

test.each(configs)(
  '%s analytical step is frame-rate independent',
  (_, config) => {
    const fine = { value: 0, velocity: 25 }
    for (let i = 0; i < 4; i++) {
      stepSpring(fine, 120, 0.016, config)
    }
    const coarse = { value: 0, velocity: 25 }
    stepSpring(coarse, 120, 0.064, config)

    expect(fine.value).toBeCloseTo(coarse.value, 6)
    expect(fine.velocity).toBeCloseTo(coarse.velocity, 6)
  },
)

test('retargeting mid-flight preserves momentum before turning around', () => {
  const state = { value: 0, velocity: 0 }
  stepSpring(state, 200, 0.08, SPRING_PRESETS.layout)
  expect(state.velocity).toBeGreaterThan(0)
  const before = state.value

  // Retarget backward: positive velocity carries it slightly forward first,
  // proving velocity continuity instead of an instant direction snap.
  stepSpring(state, -200, 0.005, SPRING_PRESETS.layout)
  expect(state.value).toBeGreaterThan(before)
})

test('dt <= 0 checks settlement without advancing', () => {
  const moving = { value: 0, velocity: 0 }
  expect(stepSpring(moving, 50, 0, SPRING_PRESETS.layout)).toBe(false)
  expect(moving).toEqual({ value: 0, velocity: 0 })

  const atRest = { value: 50, velocity: 0 }
  expect(stepSpring(atRest, 50, 0, SPRING_PRESETS.layout)).toBe(true)
})
