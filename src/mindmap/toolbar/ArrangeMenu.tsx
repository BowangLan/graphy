import { memo, useState, type RefObject } from 'react'
import type { CanvasHandle } from '../../canvas/types'
import { Button } from '../../components/ui/button'
import { CheckIcon, LayoutIcon } from '../../components/ui/icons'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '../../components/ui/menu'
import type { HeightOf } from '../../graph/layout'
import { LAYOUT_TYPES, type LayoutType } from '../../graph/layouts'
import { useLayoutShift, type FocusSnapshot } from '../hooks/use-layout-shift'
import { useReturnFocus } from '../hooks/use-return-focus'
import { GRAPH_VIEW_ID, useExploreStore } from '../state/explore'
import { useEntityTypes } from '../state/store'

const LAYOUT_LABELS: Record<LayoutType, string> = {
  cloud: 'Cloud',
  columns: 'Columns by Type',
}

export type ArrangeMenuProps = {
  canvasRef: RefObject<CanvasHandle | null>
  heightOf: HeightOf
  focusSnapshotRef: RefObject<FocusSnapshot | null>
}

/**
 * Graph-only Arrange menu that launches non-destructive arrange previews.
 * Hidden whenever a non-Graph view or transient inspection is active.
 */
export const ArrangeMenu = memo(function ArrangeMenu({
  canvasRef,
  heightOf,
  focusSnapshotRef,
}: ArrangeMenuProps) {
  const activeViewId = useExploreStore((state) => state.activeViewId)
  const activeInspection = useExploreStore((state) => state.activeInspection)
  const arrangePreview = useExploreStore((state) => state.arrangePreview)
  const entityTypes = useEntityTypes()

  const { previewArrange } = useLayoutShift({
    canvasRef,
    heightOf,
    focusSnapshotRef,
  })
  const [isOpen, setIsOpen] = useState(false)
  const finalFocus = useReturnFocus(isOpen)

  if (activeViewId !== GRAPH_VIEW_ID || activeInspection !== null) {
    return null
  }

  return (
    <Menu open={isOpen} onOpenChange={setIsOpen}>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            onMouseDown={(event) => event.preventDefault()}
            className={
              arrangePreview !== null
                ? 'border-border-strong bg-hover px-2.5 text-sm text-foreground'
                : 'border-border bg-surface px-2.5 text-sm'
            }
          />
        }
      >
        <LayoutIcon />
        Arrange
      </MenuTrigger>
      <MenuContent finalFocus={finalFocus}>
        {LAYOUT_TYPES.map((type) => {
          const isPreviewed = arrangePreview?.layout === type
          const disabled = type === 'columns' && entityTypes.length === 0
          return (
            <MenuItem
              key={type}
              disabled={disabled}
              onClick={() => previewArrange(type)}
            >
              <span className="flex items-center justify-between gap-3">
                <span>{LAYOUT_LABELS[type]}</span>
                {isPreviewed ? (
                  <CheckIcon
                    width={12}
                    height={12}
                    className="text-foreground"
                  />
                ) : null}
              </span>
            </MenuItem>
          )
        })}
      </MenuContent>
    </Menu>
  )
})
