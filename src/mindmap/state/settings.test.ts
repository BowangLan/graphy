import { expect, test } from 'vitest'
import { EDGE_TYPES } from '../../graph/model'
import { DEFAULT_SETTINGS, parseSettings } from './settings'

test.each([undefined, null, {}, 'nonsense'])(
  'parseSettings(%j) gives the defaults',
  (saved) => expect(parseSettings(saved)).toEqual(DEFAULT_SETTINGS),
)

test('parseSettings keeps valid values and drops the rest', () => {
  const saved = { grid: 'lines', snapToGrid: 'yes', scroll: 'spin', old: 1 }
  expect(parseSettings(saved)).toEqual({ ...DEFAULT_SETTINGS, grid: 'lines' })
})

test.each(EDGE_TYPES)('parseSettings accepts edgeType %s', (edgeType) => {
  expect(parseSettings({ edgeType })).toEqual({ ...DEFAULT_SETTINGS, edgeType })
})
