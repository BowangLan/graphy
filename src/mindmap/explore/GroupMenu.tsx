import { ITEM_STYLE_OPTIONS } from '../controls/options'
import { memo } from 'react'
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
import { useMenuAnchor } from '../hooks/use-menu-anchor'
import { useExploreStore } from '../state/explore'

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
export const GroupMenu = memo(function GroupMenu({ anchor, group, onClose, onEditEntityType }: GroupMenuProps) {
  const { finalFocus, virtualAnchor } = useMenuAnchor(group ? anchor?.anchorPoint : undefined, onClose)
  const soloGroupId = useExploreStore((s) => s.soloGroupId)
  const stageGroupsCount = useExploreStore((s) => s.stageGroups.length)
  const { setGroupItemStyle, setSoloGroupId, tidyGroup, removeManualFrame } = useExploreStore.getState()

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
              {ITEM_STYLE_OPTIONS.map((option) => (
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
