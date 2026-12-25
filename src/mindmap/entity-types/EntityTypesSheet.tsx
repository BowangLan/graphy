import { memo, useState } from 'react'
import { Separator } from '../../components/ui/separator'
import { Sheet, SheetContent } from '../../components/ui/sheet'
import type { EntityNodeType } from '../../graph/model'
import { EntityTypeList } from './EntityTypeList'
import { NewEntityTypeForm, type EntityTypeDraft } from './NewEntityTypeForm'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Configure the graph's dynamic entity types (label, icon, and color). Holds
 * the state that outlives closing; the content only mounts while open.
 */
export const EntityTypesSheet = memo(function EntityTypesSheet({
  open,
  onOpenChange,
}: Props) {
  const [expandedType, setExpandedType] = useState<EntityNodeType | null>(null)
  const [draft, setDraft] = useState<EntityTypeDraft>({
    label: '',
    color: 'blue',
    icon: 'tag',
  })

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        title="Entity types"
        description="Configure the icon and color for each entity type in this graph. Changes update all matching nodes."
      >
        <div className="flex flex-col gap-4">
          <EntityTypeList
            expandedType={expandedType}
            onExpandedTypeChange={setExpandedType}
          />
          <Separator />
          <NewEntityTypeForm
            draft={draft}
            onDraftChange={setDraft}
            onCreated={setExpandedType}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
})
