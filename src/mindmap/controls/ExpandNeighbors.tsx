import { MenuItem, MenuSeparator } from '../../components/ui/menu'
import type { CanvasContextMenuProps } from './CanvasContextMenu'
import { Submenu } from './Submenu'

type Props = {
  ids: readonly string[]
  expand: CanvasContextMenuProps['onExpandHops']
  selectComponent?: () => void
}

export function ExpandNeighbors({ ids, expand, selectComponent }: Props) {
  return (
    <Submenu label="Expand Neighbors" className={selectComponent ? 'min-w-48' : 'min-w-44'}>
      <MenuItem shortcut="[" onClick={() => expand(ids, 1, 'in')}>
        Incoming (+1 Hop)
      </MenuItem>
      <MenuItem shortcut="]" onClick={() => expand(ids, 1, 'out')}>
        Outgoing (+1 Hop)
      </MenuItem>
      <MenuItem onClick={() => expand(ids, 1, 'both')}>Both Directions (+1 Hop)</MenuItem>
      <MenuItem onClick={() => expand(ids, 2, 'both')}>Within 2 Hops</MenuItem>
      {selectComponent && (
        <>
          <MenuItem onClick={() => expand(ids, 3, 'both')}>Within 3 Hops</MenuItem>
          <MenuSeparator />
          <MenuItem onClick={selectComponent}>Select Connected Component</MenuItem>
        </>
      )}
    </Submenu>
  )
}
