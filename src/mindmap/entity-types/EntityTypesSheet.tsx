import { memo, useState } from 'react'
import { Sheet, SheetContent } from '../../components/ui/sheet'
import { Tab, TabPanel, Tabs, TabsList } from '../../components/ui/tabs'
import { usePopupSound } from '../sounds/use-map-sounds'
import { EntityTypeList } from './EntityTypeList'
import { NewEntityTypePopover } from './NewEntityTypePopover'
import { SchemaTab } from './SchemaTab'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type SheetTab = 'types' | 'schema'

/** Configure the graph's dynamic entity types and inspect the Schema Metagraph. */
export const EntityTypesSheet = memo(function EntityTypesSheet({
  open,
  onOpenChange,
}: Props) {
  usePopupSound(open)
  const [tab, setTab] = useState<SheetTab>('types')

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        title="Entity Types"
        description="Configure entity types or inspect the graph's live schema distribution and relation triples."
        footer={tab === 'types' ? <NewEntityTypePopover /> : undefined}
      >
        <Tabs
          value={tab}
          onValueChange={(next) => setTab(next as SheetTab)}
        >
          <TabsList>
            <Tab value="types">Types</Tab>
            <Tab value="schema">Schema</Tab>
          </TabsList>
          <TabPanel value="types">
            <EntityTypeList />
          </TabPanel>
          <TabPanel value="schema">
            <SchemaTab />
          </TabPanel>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
})
