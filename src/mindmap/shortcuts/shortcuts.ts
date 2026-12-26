const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent)
const MOD = isMac ? '⌘' : 'Ctrl'
const ALT = isMac ? '⌥' : 'Alt'

export type Shortcut = { action: string; keys: string[] }

export type ShortcutGroup = { title: string; shortcuts: Shortcut[] }

/** Keep in step with the keyboard table in docs/help/keyboard.md. */
export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Node Selected',
    shortcuts: [
      { action: 'Add Child', keys: ['Tab'] },
      { action: 'Add Sibling', keys: ['Enter'] },
      { action: 'Duplicate Selection', keys: [MOD, 'D'] },
      { action: 'Toggle Focus Layout', keys: [MOD, 'Enter'] },
      { action: 'Unfold Focus Card or Edit', keys: ['Space'] },
      { action: 'Select Nearest Node', keys: ['←', '↑', '↓', '→'] },
      { action: 'Traverse Connected Neighbors', keys: [ALT, '←', '→'] },
      { action: 'Delete', keys: [isMac ? '⌫' : 'Delete'] },
      { action: 'Unwind Mode or Deselect', keys: ['Esc'] },
    ],
  },
  {
    title: 'Canvas & Graph',
    shortcuts: [
      { action: 'Search or Query Graph', keys: [MOD, 'K'] },
      { action: 'Quick Capture Entity', keys: [MOD, 'Shift', 'N'] },
      { action: 'Hold for X-Ray Aperture', keys: ['X'] },
      { action: 'Cycle Edge Visibility', keys: ['E'] },
      { action: 'Toggle Focus Card', keys: ['I'] },
      { action: 'Toggle Table View', keys: ['T'] },
      { action: 'Summon and Connect', keys: ['C'] },
      { action: 'Pin to Working Set', keys: ['P'] },
      { action: 'Compare Selection or Toggle Radar', keys: ['M'] },
      { action: 'Unroll or Fold Path Ribbon', keys: ['U'] },
      { action: 'Step Hops or Cycle Paths', keys: ['[', ']'] },
      { action: 'Toggle Group Rail', keys: ['G'] },
      { action: 'Previous or Next Group', keys: [',', '.'] },
      { action: 'Jump to Group 1–9', keys: ['1', '…', '9'] },
      { action: 'Fit All Groups', keys: ['0'] },
    ],
  },
  {
    title: 'Editing',
    shortcuts: [
      { action: 'Finish', keys: ['Enter'] },
      { action: 'New Line', keys: ['Shift', 'Enter'] },
      { action: 'Finish and Add Child', keys: ['Tab'] },
      { action: 'Undo This Edit', keys: ['Esc'] },
    ],
  },
  {
    title: 'Selecting',
    shortcuts: [
      { action: 'Select All Nodes', keys: [MOD, 'A'] },
      { action: 'Add or Remove Node', keys: ['Shift', 'Click'] },
      { action: 'Add With a Box', keys: ['Shift', 'Drag'] },
    ],
  },
  {
    title: 'Canvas',
    shortcuts: [
      { action: 'Pan', keys: ['Space', 'Drag'] },
      { action: 'Pan, Nothing Selected', keys: ['←', '↑', '↓', '→'] },
      { action: 'Zoom In', keys: [MOD, '+'] },
      { action: 'Zoom Out', keys: [MOD, '−'] },
      { action: 'Zoom to 100%', keys: [MOD, '0'] },
      { action: 'Show Shortcuts', keys: ['?'] },
      { action: 'Open Settings', keys: [MOD, ','] },
    ],
  },
]
