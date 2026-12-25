import { memo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { PlusIcon } from '../../components/ui/icons'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import { NewEntityTypeForm } from './NewEntityTypeForm'

/** Trigger button and contextual popover for adding a new entity type. */
export const NewEntityTypePopover = memo(function NewEntityTypePopover() {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="primary" />}>
        <PlusIcon />
        Add Entity Type
      </PopoverTrigger>
      <PopoverContent
        side="left"
        align="end"
        sideOffset={8}
        title="New Entity Type"
        className="w-72"
      >
        <NewEntityTypeForm
          onCreated={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  )
})
