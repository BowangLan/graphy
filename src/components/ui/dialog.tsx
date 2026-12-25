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
        'top-1/2 left-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md -translate-1/2',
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
        <header className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
          <div className="flex min-w-0 flex-col gap-1">
            <Base.Title className="text-lg font-semibold">{title}</Base.Title>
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
                className="-mt-1 -mr-1"
              />
            }
          >
            <CloseIcon />
          </Base.Close>
        </header>
        {children && (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-4">
            {children}
          </div>
        )}
        {footer && (
          <footer className="flex justify-end gap-1.5 border-t border-border px-4 py-3">
            {footer}
          </footer>
        )}
      </Base.Popup>
    </Base.Portal>
  )
}
