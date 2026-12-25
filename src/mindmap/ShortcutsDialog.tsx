import { useLayoutEffect, useRef } from 'react'
import { Dialog, DialogContent } from '../components/ui/dialog'
import { Kbd } from '../components/ui/kbd'

const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent)
const MOD = isMac ? '⌘' : 'Ctrl'

type Shortcut = { action: string; keys: string[] }

/** Keep in step with the keyboard table in docs/features.md. */
const GROUPS: { title: string; shortcuts: Shortcut[] }[] = [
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
    ],
  },
]

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

export function ShortcutsDialog({ open, onOpenChange }: Props) {
  const previousFocusRef = useRef<Element | null>(null)

  // Runs before the dialog moves focus into itself.
  useLayoutEffect(() => {
    if (open) previousFocusRef.current = document.activeElement
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Keyboard shortcuts"
        className="max-w-2xl"
        // Back to the selected node, so its keys work again right away.
        finalFocus={() => {
          const previous = previousFocusRef.current
          return previous instanceof HTMLElement && previous !== document.body
            ? previous
            : false
        }}
      >
        <div className="grid gap-x-12 gap-y-6 sm:grid-cols-2">
          {GROUPS.map((group) => (
            <section key={group.title}>
              <h3 className="mb-2 text-sm font-medium text-muted">
                {group.title}
              </h3>
              <dl>
                {group.shortcuts.map(({ action, keys }) => (
                  <div
                    key={action}
                    className="flex min-h-9 items-center justify-between gap-4 border-t border-border py-1.5"
                  >
                    <dt>{action}</dt>
                    <dd className="flex shrink-0 gap-1">
                      {keys.map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
