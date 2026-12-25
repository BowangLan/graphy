const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent)
const MOD = isMac ? '⌘' : 'Ctrl'

export type Shortcut = { action: string; keys: string[] }

export type ShortcutGroup = { title: string; shortcuts: Shortcut[] }

/** Keep in step with the keyboard table in docs/features.md. */
export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Node Selected',
    shortcuts: [
      { action: 'Add Child', keys: ['Tab'] },
      { action: 'Add Sibling', keys: ['Enter'] },
      { action: 'Edit', keys: ['Space'] },
      { action: 'Select Nearest Node', keys: ['←', '↑', '↓', '→'] },
      { action: 'Delete', keys: [isMac ? '⌫' : 'Delete'] },
      { action: 'Deselect', keys: ['Esc'] },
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
