import { ToolbarButton } from './ToolbarButton'
import { memo } from 'react'
import { SearchIcon } from '../../components/ui/icons'
import { Kbd } from '../../components/ui/kbd'
import { Tooltip } from '../../components/ui/tooltip'
import { useExploreStore } from '../state/explore'

/** Compact toolbar button that opens the Command & Query Dialog (Cmd+K). */
export const SearchButton = memo(function SearchButton() {
  const openCommand = useExploreStore((state) => state.openCommand)

  return (
    <Tooltip label="Search or Query Graph" side="bottom">
      <ToolbarButton aria-label="Search Graph" onClick={() => openCommand('search')} className="px-2">
        <SearchIcon width={13} height={13} />
        <Kbd>⌘K</Kbd>
      </ToolbarButton>
    </Tooltip>
  )
})
