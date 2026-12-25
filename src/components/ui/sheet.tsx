import { cn } from './cn'
import {
  Dialog,
  DialogClose,
  DialogPanel,
  DialogTrigger,
  type DialogContentProps,
} from './dialog'

/** A dialog attached to an edge of the screen. */
export const Sheet = Dialog
export const SheetTrigger = DialogTrigger
export const SheetClose = DialogClose

const sides = {
  left: 'inset-y-0 left-0 w-80 max-w-[calc(100vw-2rem)] border-r data-ending-style:-translate-x-full data-starting-style:-translate-x-full',
  right:
    'inset-y-0 right-0 w-80 max-w-[calc(100vw-2rem)] border-l data-ending-style:translate-x-full data-starting-style:translate-x-full',
  top: 'inset-x-0 top-0 max-h-[calc(100dvh-2rem)] border-b data-ending-style:-translate-y-full data-starting-style:-translate-y-full',
  bottom:
    'inset-x-0 bottom-0 max-h-[calc(100dvh-2rem)] border-t data-ending-style:translate-y-full data-starting-style:translate-y-full',
}

type Props = DialogContentProps & { side?: keyof typeof sides }

export function SheetContent({ side = 'right', className, ...props }: Props) {
  return (
    <DialogPanel
      className={cn(
        'border-border bg-surface text-base text-foreground outline-none transition-[translate] duration-200 motion-reduce:transition-none',
        sides[side],
        className,
      )}
      {...props}
    />
  )
}
