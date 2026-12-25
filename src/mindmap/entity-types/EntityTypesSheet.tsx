import { memo } from 'react'
import { Sheet, SheetContent } from '../../components/ui/sheet'
import { EntityTypeList } from './EntityTypeList'
import { NewEntityTypePopover } from './NewEntityTypePopover'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Configure the graph's dynamic entity types (label, icon, and color). */
export const EntityTypesSheet = memo(function EntityTypesSheet({
  open,
  onOpenChange,
}: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        title="Entity Types"
        description="Configure the icon and color for each entity type in this graph. Changes update all matching nodes."
        footer={<NewEntityTypePopover />}
      >
        <EntityTypeList />
      </SheetContent>
    </Sheet>
  )
})
