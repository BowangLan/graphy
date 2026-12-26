import type { BuiltinCue } from '@anaarsonist/ruido'

const names: BuiltinCue[] = [
  'tap',
  'type',
  'select',
  'toggle',
  'open',
  'close',
  'success',
  'warning',
  'error',
  'notify',
  'loading',
]
export const SOUND_OPTIONS = names.map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}))

export const EVENTS = {
  hover: ['Node Hover', 'type'],
  select: ['Select Node', 'select'],
  create: ['Add Node', 'open'],
  remove: ['Delete Node', 'close'],
  lift: ['Start Drag', 'tap'],
  drop: ['Drop Node', 'toggle'],
  edit: ['Start Editing', 'open'],
  finish: ['End Editing', 'close'],
  expand: ['Expand Node', 'open'],
  collapse: ['Collapse Node', 'close'],
  edge: ['Select Edge', 'select'],
  connect: ['Connect Nodes', 'success'],
  disconnect: ['Delete Edge', 'close'],
  open: ['Open Panel', 'open'],
  close: ['Close Panel', 'close'],
  view: ['Switch View', 'toggle'],
  layout: ['Layout Preview', 'toggle'],
  inspection: ['Inspection', 'toggle'],
  preset: ['Load Preset', 'toggle'],
  change: ['Change Setting', 'toggle'],
} as const satisfies Record<string, [string, BuiltinCue]>

export type Cue = keyof typeof EVENTS
export type SoundPreference = { enabled: boolean; sound: BuiltinCue }
export type SoundPreferences = Record<Cue, SoundPreference>

export function parseSounds(saved: unknown): SoundPreferences {
  const entries: Record<string, unknown> = Object.fromEntries(
    Object.entries(saved ?? {}),
  )
  const result = {} as SoundPreferences
  for (const cue of Object.keys(EVENTS) as Cue[]) {
    const entry = entries[cue]
    const value = entry && typeof entry === 'object' ? entry : {}
    const sound = 'sound' in value ? value.sound : undefined
    result[cue] = {
      enabled:
        'enabled' in value && typeof value.enabled === 'boolean'
          ? value.enabled
          : true,
      sound: names.find((name) => name === sound) ?? EVENTS[cue][1],
    }
  }
  return result
}
