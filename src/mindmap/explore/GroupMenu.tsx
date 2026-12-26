import { memo, useEffect, useMemo } from 'react'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
} from '../../components/ui/menu'
import type { Point } from '../../geometry'
import type { GroupContainer, GroupItemStyle } from '../../graph/layouts/groups'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useExploreStore } from '../state/explore'

const VIEW_MODE_OPTIONS: readonly { value: GroupItemStyle; label: string }[] = [
  { value: 'list', label: 'List' },
  { value: 'grid', label: 'Grid' },
  { value: 'table', label: 'Table' },
  { value: 'free', label: 'Free' },
]

export type GroupMenuAnchor = {
  groupId: string
  anchorPoint: Point
}

export type GroupMenuProps = {
  anchor: GroupMenuAnchor | null
  group: GroupContainer | null
  onClose: () => void
  onEditEntityType?: (entityType: NonNullable<GroupContainer['entityType']>, anchorPoint: Point) => void
}

/** Contextual dropdown menu for a Group header's More (`⋯`) button. */
export const GroupMenu = memo(function GroupMenu({
  anchor,
  group,
  onClose,
  onEditEntityType,
}: GroupMenuProps) {
  const isOpen = anchor !== null && group !== null
  const finalFocus = useReturnFocus(isOpen)
  const soloGroupId = useExploreStore((s) => s.soloGroupId)
  const stageGroupsCount = useExploreStore((s) => s.stageGroups.length)
  const setGroupItemStyle = useExploreStore((s) => s.setGroupItemStyle)
  const setSoloGroupId = useExploreStore((s) => s.setSoloGroupId)
  const tidyGroup = useExploreStore((s) => s.tidyGroup)
  const removeManualFrame = useExploreStore((s) => s.removeManualFrame)

  useEffect(() => {
    if (!isOpen) return
    const handleDismiss = () => onClose()
    window.addEventListener('wheel', handleDismiss, { passive: true })
    window.addEventListener('resize', handleDismiss)
    return () => {
      window.removeEventListener('wheel', handleDismiss)
      window.removeEventListener('resize', handleDismiss)
    }
  }, [isOpen, onClose])

  const virtualAnchor = useMemo(() => {
    if (!anchor) return null
    const { x, y } = anchor.anchorPoint
    return {
      getBoundingClientRect: () => DOMRect.fromRect({ x, y, width: 0, height: 0 }),
    }
  }, [anchor])

  if (!anchor || !group || !virtualAnchor) return null

  const isSolo = soloGroupId === group.id
  const canSolo = stageGroupsCount >= 2
  const isFrame = group.kind === 'frame' && group.id.startsWith('frame:')

  return (
    <Menu
      open
      modal={false}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <MenuContent
        anchor={virtualAnchor}
        align="end"
        side="bottom"
        sideOffset={6}
        finalFocus={finalFocus}
        className="min-w-44"
      >
        <MenuSub>
          <MenuSubTrigger>View Mode</MenuSubTrigger>
          <MenuContent side="right" align="start" sideOffset={4} className="min-w-36">
            <MenuRadioGroup
              value={group.itemStyle}
              onValueChange={(style: GroupItemStyle) => {
                setGroupItemStyle(group.id, style)
                onClose()
              }}
            >
              {VIEW_MODE_OPTIONS.map((option) => (
                <MenuRadioItem key={option.value} value={option.value}>
                  {option.label}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuContent>
        </MenuSub>

        {(canSolo || group.isDirty || (group.kind === 'entity-type' && group.entityType && onEditEntityType)) && (
          <MenuSeparator />
        )}

        {canSolo && (
          <MenuItem
            onClick={() => {
              setSoloGroupId(isSolo ? null : group.id)
              onClose()
            }}
          >
            {isSolo ? 'Exit Solo' : 'Solo Group'}
          </MenuItem>
        )}

        {group.isDirty && (
          <MenuItem
            onClick={() => {
              tidyGroup(group.id)
              onClose()
            }}
          >
            Tidy Group
          </MenuItem>
        )}

        {group.kind === 'entity-type' && group.entityType && onEditEntityType && (
          <MenuItem
            onClick={() => {
              onEditEntityType(group.entityType!, anchor.anchorPoint)
              onClose()
            }}
          >
            Edit Entity Type…
          </MenuItem>
        )}

        {isFrame && (
          <>
            <MenuSeparator />
            <MenuItem
              variant="danger"
              onClick={() => {
                removeManualFrame(group.id.slice('frame:'.length))
                onClose()
              }}
            >
              Remove Frame
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  )
})
