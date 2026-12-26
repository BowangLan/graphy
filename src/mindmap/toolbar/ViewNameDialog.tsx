import { Button } from '../../components/ui/button'
import { Dialog, DialogContent } from '../../components/ui/dialog'
import { Field } from '../../components/ui/field'
import { Input } from '../../components/ui/input'
import { useReturnFocus } from '../hooks/use-return-focus'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  confirmLabel: string
  name: string
  onNameChange: (name: string) => void
  onConfirm: (name: string) => void
}

/** Asks for the name of a new or existing view. */
export function ViewNameDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  name,
  onNameChange,
  onConfirm,
}: Props) {
  const finalFocus = useReturnFocus(open)
  const trimmed = name.trim()
  const confirm = () => {
    if (!trimmed) return
    onConfirm(trimmed)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent
        dimmed={false}
        finalFocus={finalFocus}
        title={title}
        description={description}
        className="max-w-sm"
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!trimmed} onClick={confirm}>
              {confirmLabel}
            </Button>
          </>
        }
      >
        <Field label="View Name">
          <Input
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="View Name"
            autoFocus
            onKeyDown={(event) => {
              if (event.key === 'Enter' && trimmed) {
                event.preventDefault()
                confirm()
              }
            }}
          />
        </Field>
      </DialogContent>
    </Dialog>
  )
}
