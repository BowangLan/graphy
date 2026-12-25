import { Dialog as Base } from '@base-ui/react/dialog'

/** Also the root for a Sheet: put SheetContent inside instead. */
export const Dialog = Base.Root
/** Pass a Button as `render`. */
export const DialogTrigger = Base.Trigger
/** Pass a Button as `render`. */
export const DialogClose = Base.Close

export { DialogContent } from './dialog-content'
export { DialogPanel, type DialogPanelProps } from './dialog-panel'
