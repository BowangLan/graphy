import type { ReactNode } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import type { Point } from '../../geometry'
import type { EntityTypeConfig } from '../../graph/model'
import { useReturnFocus } from '../hooks/use-return-focus'
import { EntityTypeEditor } from './EntityTypeEditor'

type Props = {
  entity: EntityTypeConfig
  open: boolean
  onOpenChange: (open: boolean) => void
  anchorPoint?: Point
  children?: ReactNode
}

export function EntityTypePopover({
  entity,
  open,
  onOpenChange,
  anchorPoint,
  children,
}: Props) {
  const finalFocus = useReturnFocus(open)

  return (
    <Popover open={open} onOpenChange={onOpenChange} modal={!!anchorPoint}>
      {anchorPoint ? (
        <PopoverTrigger
          render={<span aria-hidden="true" />}
          tabIndex={-1}
          className="pointer-events-none fixed size-0"
          style={{ left: anchorPoint.x, top: anchorPoint.y }}
        />
      ) : (
        children
      )}
      <PopoverContent
        side={anchorPoint ? 'bottom' : 'left'}
        align="start"
        sideOffset={8}
        title="Edit Entity Type"
        finalFocus={anchorPoint ? finalFocus : undefined}
        className="max-h-[min(85vh,var(--available-height))] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto"
      >
        <EntityTypeEditor entity={entity} onRemoved={() => onOpenChange(false)} />
      </PopoverContent>
    </Popover>
  )
}
