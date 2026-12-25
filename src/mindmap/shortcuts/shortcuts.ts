const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent)
const MOD = isMac ? '⌘' : 'Ctrl'

export type Shortcut = { action: string; keys: string[] }

export type ShortcutGroup = { title: string; shortcuts: Shortcut[] }

/** Keep in step with the keyboard table in docs/features.md. */
export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Node selected',
    shortcuts: [
      { action: 'Add child', keys: ['Tab'] },
      { action: 'Add sibling', keys: ['Enter'] },
      { action: 'Edit', keys: ['Space'] },
      { action: 'Select nearest node', keys: ['←', '↑', '↓', '→'] },
      { action: 'Delete', keys: [isMac ? '⌫' : 'Delete'] },
      { action: 'Deselect', keys: ['Esc'] },
    ],
  },
  {
    title: 'Editing',
    shortcuts: [
      { action: 'Finish', keys: ['Enter'] },
      { action: 'New line', keys: ['Shift', 'Enter'] },
      { action: 'Finish and add child', keys: ['Tab'] },
      { action: 'Undo this edit', keys: ['Esc'] },
    ],
  },
  {
    title: 'Selecting',
    shortcuts: [
      { action: 'Select all nodes', keys: [MOD, 'A'] },
      { action: 'Add or remove node', keys: ['Shift', 'Click'] },
      { action: 'Add with a box', keys: ['Shift', 'Drag'] },
    ],
  },
  {
    title: 'Canvas',
    shortcuts: [
      { action: 'Pan', keys: ['Space', 'Drag'] },
      { action: 'Pan, nothing selected', keys: ['←', '↑', '↓', '→'] },
      { action: 'Zoom in', keys: [MOD, '+'] },
      { action: 'Zoom out', keys: [MOD, '−'] },
      { action: 'Zoom to 100%', keys: [MOD, '0'] },
      { action: 'Show shortcuts', keys: ['?'] },
      { action: 'Open settings', keys: [MOD, ','] },
    ],
  },
]
