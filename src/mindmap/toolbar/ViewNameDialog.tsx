import type { ReactNode } from 'react'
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
  disabled?: boolean
  defaultName?: string
  children?: ReactNode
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
  disabled,
  defaultName,
  children,
  onNameChange,
  onConfirm,
}: Props) {
  const finalFocus = useReturnFocus(open)
  const trimmed = disabled ? '' : name.trim() || defaultName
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
        <div className="flex flex-col gap-3">
          {children}
          <Field
            label="View Name"
            description={children ? 'Leave blank to use the default entity table name.' : undefined}
          >
            <Input
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder={defaultName ?? (children ? 'Table View' : 'View Name')}
              autoFocus={!children}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && trimmed) {
                  event.preventDefault()
                  confirm()
                }
              }}
            />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  )
}
