import { memo, useState, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import { Button } from '../../components/ui/button'
import { LayoutIcon } from '../../components/ui/icons'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '../../components/ui/menu'
import type { HeightOf } from '../../graph/layout'
import { LAYOUT_TYPES, type LayoutType } from '../../graph/layouts'
import * as ops from '../../graph/operations'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useShowAll } from '../hooks/use-show-all'
import { useRun } from '../state/store'

const LAYOUT_LABELS: Record<LayoutType, string> = {
  cloud: 'Cloud',
  columns: 'Columns by Type',
}

type Props = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
}

/** Arranges every node, and shows the result. */
export const LayoutMenu = memo(function LayoutMenu({
  canvasRef,
  heightOf,
}: Props) {
  const run = useRun()
  const showAll = useShowAll(canvasRef, heightOf)
  const [isOpen, setIsOpen] = useState(false)
  const finalFocus = useReturnFocus(isOpen)

  const arrange = (type: LayoutType) => {
    run(ops.arrange(type))
    showAll()
  }

  return (
    <Menu open={isOpen} onOpenChange={setIsOpen}>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            // Keep focus where it was, so finalFocus can return to it.
            onMouseDown={(event) => event.preventDefault()}
            className="border-border bg-surface px-2.5 text-sm"
          />
        }
      >
        <LayoutIcon />
        Layout
      </MenuTrigger>
      <MenuContent finalFocus={finalFocus}>
        {LAYOUT_TYPES.map((type) => (
          <MenuItem key={type} onClick={() => arrange(type)}>
            {LAYOUT_LABELS[type]}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  )
})
