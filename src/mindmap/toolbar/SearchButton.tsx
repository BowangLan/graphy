import { memo } from 'react'
import { Button } from '../../components/ui/button'
import { Kbd } from '../../components/ui/kbd'
import { useExploreStore } from '../state/explore'

/** Toolbar button that opens the Command & Query Dialog (Cmd+K). */
export const SearchButton = memo(function SearchButton() {
  const openCommand = useExploreStore((state) => state.openCommand)

  return (
    <Button
      variant="ghost"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => openCommand('search')}
      className="border-border bg-surface px-2.5 text-sm"
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <circle cx="7" cy="7" r="4.5" />
        <path d="m10.5 10.5 3.25 3.25" />
      </svg>
      <span>Search</span>
      <Kbd className="ml-0.5">⌘K</Kbd>
    </Button>
  )
})
