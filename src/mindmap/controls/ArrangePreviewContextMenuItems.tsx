import type { CanvasContextMenuProps } from './CanvasContextMenu'
import { MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator } from '../../components/ui/menu'
import { useExploreStore } from '../state/explore'
import { useEntityTypes } from '../state/store'

type Props = Pick<CanvasContextMenuProps, 'onApplyArrangePreview' | 'onCancelArrangePreview' | 'onPreviewArrange'>

/** Safe context menu shown while a non-destructive Arrange Preview is active. */
export function ArrangePreviewContextMenuItems({
  onApplyArrangePreview,
  onCancelArrangePreview,
  onPreviewArrange,
}: Props) {
  const layout = useExploreStore((state) => state.arrangePreview?.layout)
  const entityTypes = useEntityTypes()

  return (
    <MenuGroup>
      <MenuGroupLabel>Arrange Preview</MenuGroupLabel>
      <MenuItem onClick={onApplyArrangePreview}>Apply Layout</MenuItem>
      <MenuSeparator />
      <MenuItem disabled={layout === 'cloud'} onClick={() => onPreviewArrange('cloud')}>
        Preview Cloud
      </MenuItem>
      <MenuItem
        disabled={layout === 'columns' || entityTypes.length === 0}
        onClick={() => onPreviewArrange('columns')}
      >
        Preview Columns by Type
      </MenuItem>
      <MenuSeparator />
      <MenuItem shortcut="Esc" onClick={onCancelArrangePreview}>
        Cancel Preview
      </MenuItem>
    </MenuGroup>
  )
}
