import type { Camera } from '../../canvas/camera'

/** From the outside in. Each can be shown on top of the ones before it. */
const LEVELS = ['view', 'stage', 'unfold'] as const

export type StageLevel = (typeof LEVELS)[number]

/** What each level shows, or null when it's closed. */
export type StageKeys = Record<StageLevel, string | null>

export type CameraMove =
  | { kind: 'frame'; level: StageLevel }
  | { kind: 'restore'; camera: Camera }

/**
 * Decides when to move the camera as views, inspections and cards open and
 * close: opening or changing one frames it, and closing it goes back to where
 * the camera was before it opened.
 */
export function createStageCamera() {
  let keys: StageKeys = { view: null, stage: null, unfold: null }
  const saved = new Map<StageLevel, Camera>()

  return {
    update(next: StageKeys, camera: Camera | null): CameraMove | null {
      let restored: Camera | undefined
      for (const level of LEVELS) {
        if (keys[level] === null || next[level] !== null) continue
        restored ??= saved.get(level)
        saved.delete(level)
      }

      let framed: StageLevel | null = null
      for (const level of LEVELS) {
        if (next[level] === null || next[level] === keys[level]) continue
        if (keys[level] === null) {
          // One that replaces another goes back to where that one started.
          const before = restored ?? camera
          if (before) saved.set(level, before)
        }
        framed = level
      }

      keys = next
      if (framed) return { kind: 'frame', level: framed }
      return restored ? { kind: 'restore', camera: restored } : null
    },
  }
}
