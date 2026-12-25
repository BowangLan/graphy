import { expect, test } from 'vitest'
import { DEFAULT_SETTINGS, parseSettings } from './settings'

test.each([undefined, null, {}, 'nonsense'])(
  'parseSettings(%j) gives the defaults',
  (saved) => expect(parseSettings(saved)).toEqual(DEFAULT_SETTINGS),
)

test('parseSettings keeps valid values and drops the rest', () => {
  const saved = { grid: 'lines', snapToGrid: 'yes', scroll: 'spin', old: 1 }
  expect(parseSettings(saved)).toEqual({ ...DEFAULT_SETTINGS, grid: 'lines' })
})
