import { play } from '@anaarsonist/ruido'
import { useSettings } from '../state/settings'
import type { Cue } from './preferences'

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

  previewSound(cue)
}

export function previewSound(cue: Cue) {
  const { sounds, soundEvents } = useSettings.getState()
  const event = soundEvents[cue]
  if (!sounds || !event.enabled) return
  play(event.sound, {
    emphasis: cue === 'connect' || cue === 'create' ? 'normal' : 'subtle',
    volume: cue === 'hover' ? 0.16 : 0.45,
  })
}
