import type { ComponentProps, ReactNode } from 'react'
import { Dialog as Base } from '@base-ui/react/dialog'
import { Button } from '../button'
import { cn } from '../cn'
import { CloseIcon } from '../icons'
import { fade } from '../styles'

export type DialogPanelProps = {
  title: ReactNode
  description?: ReactNode
  /** Hides the visible header while keeping an accessible screen-reader title. */
  hideHeader?: boolean
  /** Actions, aligned to the end. */
  footer?: ReactNode
  /** Darkens the page behind. Turn off to keep live changes there visible. */
  dimmed?: boolean
  /** Where focus goes on close. Defaults to the trigger. */
  finalFocus?: ComponentProps<typeof Base.Popup>['finalFocus']
  className?: string
  bodyClassName?: string
  children?: ReactNode
}

/** Unpositioned panel shared by DialogContent and SheetContent. */
export function DialogPanel({
  title,
  description,
  hideHeader = false,
  footer,
  dimmed = true,
  finalFocus,
  className,
  bodyClassName,
  children,
}: DialogPanelProps) {
  return (
    <Base.Portal>
      <Base.Backdrop
        className={cn('fixed inset-0 z-50', dimmed && 'bg-black/70', fade)}
      />
      <Base.Popup
        finalFocus={finalFocus}
        className={cn('fixed z-50 flex flex-col', className)}
      >
        {hideHeader ? (
          <Base.Title className="sr-only">{title}</Base.Title>
        ) : (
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
        )}
        {children && (
          <div
            className={cn(
              'min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-4',
              bodyClassName,
            )}
          >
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
