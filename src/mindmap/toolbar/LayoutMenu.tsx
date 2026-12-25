import { memo, useState, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import { Button } from '../../components/ui/button'
import { LayoutIcon } from '../../components/ui/icons'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '../../components/ui/menu'
import type { HeightOf } from '../../graph/layout'
import { LAYOUT_TYPES, type LayoutType } from '../../graph/layouts'
import { AxisConfigPopover } from '../explore/AxisConfigPopover'
import { PivotConfigPopover } from '../explore/PivotConfigPopover'
import { useLayoutShift, type FocusSnapshot } from '../hooks/use-layout-shift'
import { useReturnFocus } from '../hooks/use-return-focus'

const LAYOUT_LABELS: Record<LayoutType, string> = {
  cloud: 'Cloud',
  columns: 'Columns by Type',
}

type Props = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  focusSnapshotRef: RefObject<FocusSnapshot | null>
}

/** Arranges every node, or launches spatial Axis-Morph and Pivot Matrix modes. */
export const LayoutMenu = memo(function LayoutMenu({
  canvasRef,
  heightOf,
  focusSnapshotRef,
}: Props) {
  const { arrange } = useLayoutShift({ canvasRef, heightOf, focusSnapshotRef })
  const [isOpen, setIsOpen] = useState(false)
  const [axisDialog, setAxisDialog] = useState<'kanban' | 'timeline' | null>(
    null,
  )
  const [pivotOpen, setPivotOpen] = useState(false)
  const finalFocus = useReturnFocus(isOpen)

  return (
    <>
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
          <MenuSeparator />
          <MenuItem onClick={() => setAxisDialog('kanban')}>
            Group By Property…
          </MenuItem>
          <MenuItem onClick={() => setAxisDialog('timeline')}>
            Timeline By…
          </MenuItem>
          <MenuItem onClick={() => setPivotOpen(true)}>Pivot Matrix…</MenuItem>
        </MenuContent>
      </Menu>

      <AxisConfigPopover
        open={axisDialog !== null}
        onOpenChange={(open) => {
          if (!open) setAxisDialog(null)
        }}
        initialTimeline={axisDialog === 'timeline'}
      />

      <PivotConfigPopover open={pivotOpen} onOpenChange={setPivotOpen} />
    </>
  )
})
