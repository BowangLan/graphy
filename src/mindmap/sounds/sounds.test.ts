import { play } from '@anaarsonist/ruido'
import { afterEach, expect, test, vi } from 'vitest'
import * as ops from '../../graph/operations'
import { makeTestGraph, testEdge, testNode } from '../../graph/testing'
import { parseSettings, useSettings } from '../state/settings'
import { playSound, previewSound } from './player'
import { graphCue } from './use-map-sounds'

vi.mock('@anaarsonist/ruido', () => ({ play: vi.fn(), stopAll: vi.fn() }))

test('one cue covers creating a child, its connection and its edit', () => {
  const graph = makeTestGraph({ nodes: [testNode('a')] })
  const before = graph.state
  const added = graph.run(ops.addChild('a'))
  expect(graphCue(added, before)).toBe('create')
  expect(graphCue(before, added)).toBe('remove')
})

test('selection, editing and connection changes have distinct feedback', () => {
  const graph = makeTestGraph({ nodes: [testNode('a'), testNode('b')] })
  const before = graph.state
  const selected = graph.run(ops.selectNodes(['b']))
  expect(graphCue(selected, before)).toBe('select')
  expect(graphCue(graph.run(ops.selectNodes(['b'])), selected)).toBeUndefined()
  const editing = graph.run(ops.edit('b'))
  expect(graphCue(editing, selected)).toBe('edit')
  expect(graphCue(graph.run(ops.stopEditing('b')), editing)).toBe('finish')
  const connected = {
    ...before,
    document: { ...before.document, edges: [testEdge('a', 'b')] },
  }
  expect(graphCue(connected, before)).toBe('connect')
  expect(graphCue(before, connected)).toBe('disconnect')
})

test('drag updates and typing are silent', () => {
  const graph = makeTestGraph({ nodes: [testNode('a')] })
  const before = graph.state
  expect(graphCue(graph.run(ops.moveNode('a', 10, 20)), before)).toBeUndefined()
  const editing = graph.run(ops.edit('a'))
  expect(
    graphCue(graph.run(ops.setData('a', { text: 'abc' })), editing),
  ).toBeUndefined()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

test('mute prevents audio initialization and simultaneous cues play once', () => {
  expect(parseSettings({ sounds: false }).sounds).toBe(false)
  expect(parseSettings({ sounds: 'false' }).sounds).toBe(true)
  const settings = vi.spyOn(useSettings, 'getState')
  settings.mockReturnValueOnce(parseSettings({ sounds: false }))
  vi.stubGlobal('window', {})
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: true } })
  const clock = vi.spyOn(performance, 'now').mockReturnValue(100)
  playSound('open')
  expect(play).not.toHaveBeenCalled()
  playSound('hover')
  expect(play).toHaveBeenCalledWith('type', {
    emphasis: 'subtle',
    volume: 0.16,
  })
  clock.mockReturnValue(110)
  playSound('hover')
  expect(play).toHaveBeenCalledOnce()
  playSound('select')
  playSound('close')
  expect(play).toHaveBeenCalledTimes(2)
  expect(play).toHaveBeenLastCalledWith('select', {
    emphasis: 'subtle',
    volume: 0.45,
  })
})

test('custom sounds and individual mute apply to playback and previews', () => {
  const settings = parseSettings({
    soundEvents: { edit: { enabled: false }, open: { sound: 'notify' } },
  })
  vi.spyOn(useSettings, 'getState').mockReturnValue(settings)
  vi.stubGlobal('window', {})
  const clock = vi.spyOn(performance, 'now').mockReturnValue(1000)
  playSound('edit')
  previewSound('edit')
  expect(play).not.toHaveBeenCalled()
  clock.mockReturnValue(1050)
  playSound('open')
  previewSound('open')
  expect(play).toHaveBeenCalledTimes(2)
  expect(play).toHaveBeenCalledWith('notify', expect.anything())
  settings.sounds = false
  previewSound('open')
  expect(play).toHaveBeenCalledTimes(2)
})
