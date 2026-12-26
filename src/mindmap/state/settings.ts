import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GridStyle } from '../../canvas/grid'
import { EDGE_TYPES, NODE_COLORS } from '../../graph/model'
import type { EdgeType, NodeColor } from '../../graph/model'
import { parseSounds, type SoundPreferences } from '../sounds/preferences'

/** What happens when a single node is selected. */
export type FocusBehavior = 'highlight' | 'relayout'

/** Preferences for this browser, not part of a map. */
export type Settings = {
  soundEvents: SoundPreferences
  sounds: boolean
  grid: GridStyle
  /** Applies to nodes as they're dragged. */
  snapToGrid: boolean
  /** What scrolling does without a modifier key. */
  scroll: 'pan' | 'zoom'
  /** Applies to every edge, existing and new. */
  edgeType: EdgeType
  newNodeColor: NodeColor | 'none'
  /** Highlight the selected node, or relayout around it. */
  focusBehavior: FocusBehavior
  /** In focus layout, hide nodes not connected to the focused node. */
  focusHideOthers: boolean
  /** In focus layout, expand the focused node to show its details. */
  focusExpandNode: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  soundEvents: parseSounds(null),
  sounds: true,
  grid: 'dots',
  snapToGrid: false,
  scroll: 'pan',
  edgeType: 'curve',
  newNodeColor: 'none',
  focusBehavior: 'highlight',
  focusHideOthers: false,
  focusExpandNode: false,
}

type SimpleSettings = Omit<Settings, 'soundEvents'>
const ALLOWED: { [K in keyof SimpleSettings]: readonly Settings[K][] } = {
  sounds: [true, false],
  grid: ['dots', 'lines', 'none'],
  snapToGrid: [true, false],
  scroll: ['pan', 'zoom'],
  edgeType: EDGE_TYPES,
  newNodeColor: ['none', ...NODE_COLORS],
  focusBehavior: ['highlight', 'relayout'],
  focusHideOthers: [true, false],
  focusExpandNode: [true, false],
}

/** Uses the default for anything missing or no longer valid. */
export function parseSettings(saved: unknown): Settings {
  const settings = { ...DEFAULT_SETTINGS }
  for (const [key, value] of Object.entries(saved ?? {})) {
    if (key === 'soundEvents') settings.soundEvents = parseSounds(value)
    else if (
      Object.hasOwn(ALLOWED, key) &&
      (ALLOWED[key as keyof SimpleSettings] as readonly unknown[]).includes(
        value,
      )
    ) {
      Object.assign(settings, { [key]: value })
    }
  }
  return settings
}

/** Saved in this browser. Change them with `useSettings.setState`. */
export const useSettings = create<Settings>()(
  persist(() => DEFAULT_SETTINGS, {
    name: 'graphy-settings',
    merge: parseSettings,
  }),
)
