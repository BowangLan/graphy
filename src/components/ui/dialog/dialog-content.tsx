import { cn } from '../cn'
import { popup } from '../styles'
import { DialogPanel, type DialogPanelProps } from './dialog-panel'

export function DialogContent({ className, ...props }: DialogPanelProps) {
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
