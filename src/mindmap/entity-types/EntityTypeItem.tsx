import { memo, useState } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import type { EntityTypeConfig } from '../../graph/model'
import { Icon } from '../../icons/Icon'
import { getNodeColor } from '../appearance/colors'
import { useGraph } from '../state/store'
import { EntityTypeEditor } from './EntityTypeEditor'

type Props = {
  entity: EntityTypeConfig
}

/** An entity type and how many nodes use it. Opens a contextual popover to edit it. */
export const EntityTypeItem = memo(function EntityTypeItem({ entity }: Props) {
  const [open, setOpen] = useState(false)
  const count = useGraph(
    ({ document }) =>
      document.nodes.filter((node) => node.type === entity.type).length,
  )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="flex w-full items-center gap-2 border border-border bg-background px-2.5 py-2 text-left transition-colors hover:bg-hover data-popup-open:bg-hover">
        <span
          className="flex size-4 shrink-0 items-center justify-center text-muted"
          style={{ color: getNodeColor(entity) }}
        >
          <Icon name={entity.icon} size={14} />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium text-foreground">
          {entity.label}
        </span>
        <span className="text-xs text-muted tabular-nums">{count}</span>
      </PopoverTrigger>
      <PopoverContent
        side="left"
        align="start"
        sideOffset={8}
        title="Edit Entity Type"
        className="w-72"
      >
        <EntityTypeEditor entity={entity} onRemoved={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  )
})
