import type { ComponentProps, ReactNode } from 'react'
import { Dialog as Base } from '@base-ui/react/dialog'
import { Button } from './button'
import { cn } from './cn'
import { CloseIcon } from './icons'
import { fade, popup } from './styles'

/** Also the root for a Sheet: put SheetContent inside instead. */
export const Dialog = Base.Root
/** Pass a Button as `render`. */
export const DialogTrigger = Base.Trigger
/** Pass a Button as `render`. */
export const DialogClose = Base.Close

export type DialogContentProps = {
  title: ReactNode
  description?: ReactNode
  /** Actions, aligned to the end. */
  footer?: ReactNode
  /** Darkens the page behind. Turn off to keep live changes there visible. */
  dimmed?: boolean
  /** Where focus goes on close. Defaults to the trigger. */
  finalFocus?: ComponentProps<typeof Base.Popup>['finalFocus']
  className?: string
  children?: ReactNode
}

export function DialogContent({ className, ...props }: DialogContentProps) {
  return (
    <DialogPanel
      className={cn(
        popup,
        'top-1/2 left-1/2 max-h-[calc(100dvh-3rem)] w-[calc(100vw-3rem)] max-w-md -translate-1/2',
        className,
      )}
      {...props}
    />
  )
}

/** Unpositioned panel shared by DialogContent and SheetContent. */
export function DialogPanel({
  title,
  description,
  footer,
  dimmed = true,
  finalFocus,
  className,
  children,
}: DialogContentProps) {
  return (
    <Base.Portal>
      <Base.Backdrop
        className={cn('fixed inset-0 z-50', dimmed && 'bg-black/70', fade)}
      />
      <Base.Popup
        finalFocus={finalFocus}
        className={cn('fixed z-50 flex flex-col', className)}
      >
        <header className="flex items-start justify-between gap-4 p-6 pb-4">
          <div className="flex min-w-0 flex-col gap-2">
            <Base.Title className="text-base font-semibold">{title}</Base.Title>
            {description && (
              <Base.Description className="text-sm text-muted">
                {description}
              </Base.Description>
            )}
          </div>
          <Base.Close
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close"
                className="-mt-2 -mr-2"
              />
            }
          >
            <CloseIcon />
          </Base.Close>
        </header>
        {children && (
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-6">
            {children}
          </div>
        )}
        {footer && (
          <footer className="flex justify-end gap-2 border-t border-border px-6 py-4">
            {footer}
          </footer>
        )}
      </Base.Popup>
    </Base.Portal>
  )
}
