import { memo } from 'react'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import { useReturnFocus } from '../hooks/use-return-focus'
import { SHORTCUT_GROUPS } from './shortcuts'
import { ShortcutSection } from './ShortcutSection'

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

export const ShortcutsDialog = memo(function ShortcutsDialog({
  open,
  onOpenChange,
}: Props) {
  const finalFocus = useReturnFocus(open)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Keyboard shortcuts"
        className="max-w-2xl"
        finalFocus={finalFocus}
      >
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {SHORTCUT_GROUPS.map((group) => (
            <ShortcutSection key={group.title} group={group} />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
})
