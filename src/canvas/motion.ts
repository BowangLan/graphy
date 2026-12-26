import type { Point } from '../geometry'
import type { Camera } from './camera'
import {
  SPRING_PRESETS,
  stepSpring,
  ZOOM_REST,
  type SpringConfig,
  type SpringState,
} from './spring'
import type { CanvasItem } from './types'

export { SPRING_PRESETS, type SpringConfig } from './spring'

/** Caps frame delta (seconds) so tab switches don't cause huge jumps. */
const MAX_DT = 0.064

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Tells where to draw an item. Returns the item itself when it's at rest. */
export type GetPosition = (item: CanvasItem) => Point

type ItemSpring = {
  x: SpringState
  y: SpringState
  target: Point
  config: SpringConfig
}

type CameraSpring = {
  x: SpringState
  y: SpringState
  zoom: SpringState
  target: Camera
  config: SpringConfig
}

export type MotionStepResult = {
  /** Current animated camera if the camera spring ran this step, else null. */
  camera: Camera | null
  /** Whether any item or camera spring is still moving. */
  isMoving: boolean
}

/**
 * Centralized spring-physics motion engine for the canvas.
 *
 * Drives both item positions and camera framing in a single simulation step
 * with full velocity continuity when targets change mid-flight.
 */
export function createCanvasMotion() {
  let places = new Map<string, Point>()
  let activeOverrides: ReadonlyMap<string, Point> | null = null
  let activeDrag: ReadonlyMap<string, Point> | null = null
  const itemSprings = new Map<string, ItemSpring>()
  let cameraSpring: CameraSpring | null = null
  let lastTime: number | null = null

  const stepSprings = (dt: number): Camera | null => {
    for (const [id, spring] of itemSprings) {
      const doneX = stepSpring(spring.x, spring.target.x, dt, spring.config)
      const doneY = stepSpring(spring.y, spring.target.y, dt, spring.config)
      if (doneX && doneY) itemSprings.delete(id)
    }

    if (!cameraSpring) return null
    const { x, y, zoom, target, config } = cameraSpring
    const zoomConfig: SpringConfig = { ...config, ...ZOOM_REST }
    const doneX = stepSpring(x, target.x, dt, config)
    const doneY = stepSpring(y, target.y, dt, config)
    const doneZoom = stepSpring(zoom, target.zoom, dt, zoomConfig)

    if (doneX && doneY && doneZoom) {
      cameraSpring = null
      return target
    }
    return { x: x.value, y: y.value, zoom: zoom.value }
  }

  const advanceTo = (now: number): Camera | null => {
    if (lastTime === null) {
      lastTime = now
      return null
    }
    const dt = Math.min(MAX_DT, Math.max(0, (now - lastTime) / 1000))
    lastTime = now
    if (dt === 0) return null
    return stepSprings(dt)
  }

  const isMoving = () => itemSprings.size > 0 || cameraSpring !== null

  const retargetItem = (
    id: string,
    from: Point,
    to: Point,
    config: SpringConfig | null,
  ) => {
    if (from.x === to.x && from.y === to.y) return

    if (!config) {
      itemSprings.delete(id)
      return
    }

    const existing = itemSprings.get(id)
    if (existing) {
      existing.target = { x: to.x, y: to.y }
      existing.config = config
    } else {
      itemSprings.set(id, {
        x: { value: from.x, velocity: 0 },
        y: { value: from.y, velocity: 0 },
        target: { x: to.x, y: to.y },
        config,
      })
    }
  }

  return {
    /**
     * Syncs item targets. Items whose coordinates changed retarget their
     * spring (preserving velocity), or snap immediately when `config` is null.
     * Newly added items appear in place without animating. Active ephemeral
     * overrides take precedence over real item coordinates.
     */
    syncItems(
      items: readonly CanvasItem[],
      config: SpringConfig | null,
      now: number,
    ) {
      if (isMoving()) advanceTo(now)

      const next = new Map<string, Point>()
      for (const item of items) {
        const { id, x, y } = item
        next.set(id, { x, y })
        const previous = places.get(id)
        if (!previous) continue

        if (activeDrag?.has(id) || activeOverrides?.has(id)) continue

        retargetItem(id, previous, { x, y }, config)
      }

      for (const id of itemSprings.keys()) {
        if (!next.has(id)) itemSprings.delete(id)
      }
      places = next

      if (isMoving() && lastTime === null) lastTime = now
      if (!isMoving()) lastTime = null
    },

    /**
     * Applies or clears ephemeral position overrides (e.g. summoning nodes into
     * temporary slots). Retargets any item whose effective target changed while
     * preserving velocity, and springs back to real coordinates when cleared.
     */
    setOverrides(
      overrides: ReadonlyMap<string, Point> | null,
      config: SpringConfig | null,
      now: number,
    ) {
      if (isMoving()) advanceTo(now)

      const nextOverrides =
        overrides && overrides.size > 0 ? new Map(overrides) : null

      const affectedIds = new Set<string>()
      if (activeOverrides) {
        for (const id of activeOverrides.keys()) affectedIds.add(id)
      }
      if (nextOverrides) {
        for (const id of nextOverrides.keys()) affectedIds.add(id)
      }

      for (const id of affectedIds) {
        const realPlace = places.get(id)
        if (!realPlace || activeDrag?.has(id)) continue
        const prevTarget = activeOverrides?.get(id) ?? realPlace
        const nextTarget = nextOverrides?.get(id) ?? realPlace
        retargetItem(id, prevTarget, nextTarget, config)
      }

      activeOverrides = nextOverrides

      if (isMoving() && lastTime === null) lastTime = now
      if (!isMoving()) lastTime = null
    },

    /**
     * Holds dragged items at the pointer, above any override. A null `config`
     * puts them there at once, dropping springs they were on. Items let go of
     * spring to their target with `releaseConfig`.
     */
    setDragOverrides(
      overrides: ReadonlyMap<string, Point> | null,
      config: SpringConfig | null,
      releaseConfig: SpringConfig | null,
      now: number,
    ) {
      if (isMoving()) advanceTo(now)

      const nextDrag = overrides?.size ? new Map(overrides) : null
      const targetOf = (id: string) =>
        activeOverrides?.get(id) ?? places.get(id)

      for (const [id, to] of nextDrag ?? []) {
        const from = activeDrag?.get(id) ?? targetOf(id)
        if (!config) itemSprings.delete(id)
        else if (from) retargetItem(id, from, to, config)
      }
      for (const [id, from] of activeDrag ?? []) {
        const to = targetOf(id)
        if (to && !nextDrag?.has(id)) retargetItem(id, from, to, releaseConfig)
      }
      activeDrag = nextDrag

      if (isMoving() && lastTime === null) lastTime = now
      if (!isMoving()) lastTime = null
    },

    /**
     * Animates the camera from `from` to `to` with spring physics, preserving
     * current velocity if a camera animation is already in flight. Pass `null`
     * for `config` to cancel any active camera spring.
     */
    setCameraTarget(
      from: Camera,
      to: Camera,
      config: SpringConfig | null = SPRING_PRESETS.camera,
      now: number,
    ) {
      if (!config) {
        cameraSpring = null
        if (!isMoving()) lastTime = null
        return
      }

      if (isMoving()) advanceTo(now)

      if (cameraSpring) {
        cameraSpring.target = to
        cameraSpring.config = config
      } else {
        const dx = Math.abs(from.x - to.x)
        const dy = Math.abs(from.y - to.y)
        const dz = Math.abs(from.zoom - to.zoom)
        const restDelta = config.restDelta ?? 0.05
        if (dx <= restDelta && dy <= restDelta && dz <= ZOOM_REST.restDelta) {
          return
        }
        cameraSpring = {
          x: { value: from.x, velocity: 0 },
          y: { value: from.y, velocity: 0 },
          zoom: { value: from.zoom, velocity: 0 },
          target: to,
          config,
        }
      }

      if (lastTime === null) lastTime = now
    },

    /** Stops any active camera spring (e.g. when the user pans or zooms). */
    stopCamera() {
      cameraSpring = null
      if (!isMoving()) lastTime = null
    },

    /** Advances all active springs to `now` in lockstep. */
    step(now: number): MotionStepResult {
      if (!isMoving()) {
        lastTime = null
        return { camera: null, isMoving: false }
      }
      const camera = advanceTo(now)
      const moving = isMoving()
      if (!moving) lastTime = null
      return { camera, isMoving: moving }
    },

    /** Current simulated position of an item, or its active override / item if at rest. */
    getPosition(item: CanvasItem): Point {
      const spring = itemSprings.get(item.id)
      if (spring) return { x: spring.x.value, y: spring.y.value }
      return activeDrag?.get(item.id) ?? activeOverrides?.get(item.id) ?? item
    },

    isMoving,
  }
}

export type CanvasMotion = ReturnType<typeof createCanvasMotion>
