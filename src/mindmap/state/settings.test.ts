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

test('parseSettings accepts valid focus behavior settings and drops invalid ones', () => {
  expect(
    parseSettings({
      focusBehavior: 'relayout',
      focusHideOthers: true,
      focusExpandNode: true,
    }),
  ).toEqual({
    ...DEFAULT_SETTINGS,
    focusBehavior: 'relayout',
    focusHideOthers: true,
    focusExpandNode: true,
  })
  expect(
    parseSettings({
      focusBehavior: 'invalid',
      focusHideOthers: 'yes',
      focusExpandNode: 1,
    }),
  ).toEqual(DEFAULT_SETTINGS)
})

test('saved sound choices survive reload independently of master mute', () => {
  const saved = {
    ...DEFAULT_SETTINGS,
    sounds: false,
    soundEvents: {
      ...DEFAULT_SETTINGS.soundEvents,
      hover: { enabled: false, sound: 'notify' },
      edit: { enabled: true, sound: 'tap' },
    },
  }
  expect(parseSettings(JSON.parse(JSON.stringify(saved)))).toEqual(saved)
})

test('invalid and missing event fields fall back independently', () => {
  const { soundEvents } = parseSettings({
    soundEvents: {
      hover: { enabled: false, sound: 'missing' },
      select: { enabled: 'no', sound: 'toggle' },
      open: null,
      obsolete: {},
    },
  })
  expect(soundEvents).toEqual({
    ...DEFAULT_SETTINGS.soundEvents,
    hover: { enabled: false, sound: 'type' },
    select: { enabled: true, sound: 'toggle' },
  })
})
