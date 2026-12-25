import { memo, useMemo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { CheckIcon } from '../../components/ui/icons'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '../../components/ui/menu'
import { getTopologyLensMatches, type TopologyLensId } from '../../graph/queries'
import { LENS_ITEMS, LENS_LABELS } from '../explore/explore-helpers'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useExploreStore } from '../state/explore'
import { useEntityTypes, useGraph } from '../state/store'

/** Toolbar menu for activating structural topology lenses with live match counts. */
export const LensesMenu = memo(function LensesMenu() {
  const document = useGraph((graph) => graph.document)
  const entityTypes = useEntityTypes()
  const activeLens = useExploreStore((state) => state.activeLens)
  const setActiveLens = useExploreStore((state) => state.setActiveLens)
  const [isOpen, setIsOpen] = useState(false)
  const finalFocus = useReturnFocus(isOpen)

  const counts = useMemo(() => {
    if (!isOpen) return null
    const map = new Map<TopologyLensId, number>()
    for (const item of LENS_ITEMS) {
      map.set(item.id, getTopologyLensMatches(document, item.id).nodeIds.size)
    }
    return map
  }, [isOpen, document])

  if (document.edges.length === 0 && entityTypes.length === 0) return null

  return (
    <Menu open={isOpen} onOpenChange={setIsOpen}>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            onMouseDown={(event) => event.preventDefault()}
            className={
              activeLens
                ? 'border-border-strong bg-hover px-2.5 text-sm text-foreground'
                : 'border-border bg-surface px-2.5 text-sm'
            }
          />
        }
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
          <circle cx="8" cy="8" r="5.5" />
          <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
        </svg>
        <span>{activeLens ? LENS_LABELS[activeLens] : 'Lenses'}</span>
      </MenuTrigger>
      <MenuContent finalFocus={finalFocus} className="min-w-56">
        {LENS_ITEMS.map((item) => {
          const isSelected = activeLens === item.id
          const matchCount = counts?.get(item.id) ?? 0
          return (
            <MenuItem
              key={item.id}
              onClick={() => setActiveLens(isSelected ? null : item.id)}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="inline-flex size-3.5 items-center justify-center text-foreground">
                    {isSelected ? <CheckIcon width={12} height={12} /> : null}
                  </span>
                  <span className={isSelected ? 'text-foreground' : undefined}>
                    {item.label}
                  </span>
                </span>
                <span className="text-xs text-muted tabular-nums">
                  {matchCount}
                </span>
              </span>
            </MenuItem>
          )
        })}
        <MenuSeparator />
        <MenuItem
          disabled={activeLens === null}
          onClick={() => setActiveLens(null)}
        >
          Off
        </MenuItem>
      </MenuContent>
    </Menu>
  )
})
