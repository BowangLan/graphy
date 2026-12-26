import { expect, test } from 'vitest'
import type { Camera } from '../../canvas/camera'
import { createStageCamera } from './stage-camera'

const at = (x: number): Camera => ({ x, y: 0, zoom: 1 })
const closed = { view: null, stage: null, unfold: null }

test('frames what opens or changes, and goes back when it closes', () => {
  const camera = createStageCamera()
  expect(camera.update(closed, at(0))).toBeNull()
  expect(camera.update({ ...closed, view: 'board' }, at(1))).toEqual({
    kind: 'frame',
    level: 'view',
  })
  expect(camera.update({ ...closed, view: 'board' }, at(2))).toBeNull()
  expect(camera.update({ ...closed, view: 'table' }, at(3))).toEqual({
    kind: 'frame',
    level: 'view',
  })
  expect(camera.update(closed, at(4))).toEqual({ kind: 'restore', camera: at(1) })
  expect(camera.update(closed, at(5))).toBeNull()
})

test('closing an inspection returns to its view, and closing both to the graph', () => {
  const camera = createStageCamera()
  camera.update({ ...closed, view: 'board' }, at(1))
  camera.update({ ...closed, view: 'board', stage: 'gravity' }, at(2))
  expect(camera.update({ ...closed, view: 'board' }, at(3))).toEqual({
    kind: 'restore',
    camera: at(2),
  })
  camera.update({ view: 'board', stage: 'gravity', unfold: 'a' }, at(4))
  expect(camera.update(closed, at(5))).toEqual({ kind: 'restore', camera: at(1) })
})

test('one that replaces another keeps the camera from before both', () => {
  const camera = createStageCamera()
  camera.update({ ...closed, stage: 'gravity' }, at(1))
  expect(camera.update({ ...closed, view: 'board' }, at(2))).toEqual({
    kind: 'frame',
    level: 'view',
  })
  expect(camera.update(closed, at(3))).toEqual({ kind: 'restore', camera: at(1) })
})
