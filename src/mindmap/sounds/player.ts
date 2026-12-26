import { play, type BuiltinCue } from '@anaarsonist/ruido'
import { useSettings } from '../state/settings'

const cues = {
  hover: 'type',
  select: 'select',
  create: 'open',
  remove: 'close',
  connect: 'success',
  lift: 'tap',
  drop: 'toggle',
  open: 'open',
  close: 'close',
  change: 'toggle',
} as const satisfies Record<string, BuiltinCue>

export type Cue = keyof typeof cues

let lastPlayed = -Infinity
let lastHover = -Infinity

export function playSound(cue: Cue) {
  if (!useSettings.getState().sounds || typeof window === 'undefined') return
  const now = performance.now()
  // Several state changes can belong to one gesture, e.g. connect and close.
  if (now - lastPlayed < 35) return
  if (cue === 'hover') {
    // Sweeping across a dense map should stay quiet and never mask a click.
    if (
      now - lastHover < 100 ||
      navigator.userActivation?.hasBeenActive === false
    )
      return
    lastHover = now
  } else {
    lastPlayed = now
  }

  play(cues[cue], {
    emphasis: cue === 'connect' || cue === 'create' ? 'normal' : 'subtle',
    volume: cue === 'hover' ? 0.16 : 0.45,
  })
}
