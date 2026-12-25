import { memo } from 'react'
import { Button } from '../../components/ui/button'
import { SearchIcon } from '../../components/ui/icons'
import { Kbd } from '../../components/ui/kbd'
import { Tooltip } from '../../components/ui/tooltip'
import { useExploreStore } from '../state/explore'

/** Compact toolbar button that opens the Command & Query Dialog (Cmd+K). */
export const SearchButton = memo(function SearchButton() {
  const openCommand = useExploreStore((state) => state.openCommand)

  return (
    <Tooltip label="Search or Query Graph" side="bottom">
      <Button
        variant="ghost"
        aria-label="Search Graph"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => openCommand('search')}
        className="border-border bg-surface px-2 text-sm"
      >
        <SearchIcon width={13} height={13} />
        <Kbd>⌘K</Kbd>
      </Button>
    </Tooltip>
  )
})
