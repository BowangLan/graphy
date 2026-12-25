import { memo, useState } from 'react'
import { Button } from '../../components/ui/button'
import { CheckIcon } from '../../components/ui/icons'
import { Kbd } from '../../components/ui/kbd'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '../../components/ui/menu'
import { CURTAIN_OPTIONS } from '../explore/explore-helpers'
import { useReturnFocus } from '../hooks/use-return-focus'
import { resolveCurtainMode, useExploreStore } from '../state/explore'
import { useGraph } from '../state/store'

/** Toolbar control for Edge Curtain mode (Auto, Quiet, Stubs, All). */
export const EdgesControl = memo(function EdgesControl() {
  const curtainMode = useExploreStore((state) => state.curtainMode)
  const setCurtainMode = useExploreStore((state) => state.setCurtainMode)
  const edgeCount = useGraph(({ document }) => document.edges.length)
  const [isOpen, setIsOpen] = useState(false)
  const finalFocus = useReturnFocus(isOpen)

  const resolvedAuto = resolveCurtainMode('auto', edgeCount)
  const activeOption = CURTAIN_OPTIONS.find((opt) => opt.value === curtainMode)

  return (
    <Menu open={isOpen} onOpenChange={setIsOpen}>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            onMouseDown={(event) => event.preventDefault()}
            className="border-border bg-surface px-2.5 text-sm"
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
          <path d="M2 12c4 0 4-8 8-8h4M11 1.5 14 4l-3 2.5" />
        </svg>
        <span>
          {curtainMode === 'auto'
            ? 'Edges'
            : `Edges · ${activeOption?.label ?? curtainMode}`}
        </span>
      </MenuTrigger>
      <MenuContent finalFocus={finalFocus} className="min-w-52">
        {CURTAIN_OPTIONS.map((option) => {
          const isSelected = curtainMode === option.value
          const suffix =
            option.value === 'auto'
              ? resolvedAuto === 'quiet'
                ? 'Quiet'
                : 'All'
              : undefined
          return (
            <MenuItem
              key={option.value}
              onClick={() => setCurtainMode(option.value)}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <span className="inline-flex size-3.5 items-center justify-center text-foreground">
                    {isSelected ? <CheckIcon width={12} height={12} /> : null}
                  </span>
                  <span className={isSelected ? 'text-foreground' : undefined}>
                    {option.label}
                  </span>
                </span>
                <span className="text-xs text-muted">
                  {suffix ?? option.hint}
                </span>
              </span>
            </MenuItem>
          )
        })}
        <MenuSeparator />
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-muted">
          <span>Hold X for X-Ray</span>
          <Kbd>X</Kbd>
        </div>
      </MenuContent>
    </Menu>
  )
})
