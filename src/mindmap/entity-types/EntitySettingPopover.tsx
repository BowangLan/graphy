import type { ReactNode } from 'react'
import { Button } from '../../components/ui/button'
import { ChevronDownIcon } from '../../components/ui/icons'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'

type Props = {
  title: string
  summary: ReactNode
  children: ReactNode
  wide?: boolean
}

export function EntitySettingPopover({
  title,
  summary,
  children,
  wide,
}: Props) {
  return (
    <Popover>
      <PopoverTrigger
        render={<Button variant="ghost" />}
        className="h-9 w-full justify-start px-2.5 text-foreground"
      >
        <span className="shrink-0">{title}</span>
        <span className="ml-auto min-w-0 truncate text-sm font-normal text-muted">
          {summary}
        </span>
        <ChevronDownIcon className="size-3 shrink-0 -rotate-90 text-muted" />
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={8}
        title={title}
        className={`max-h-[min(85vh,var(--available-height))] max-w-[calc(100vw-2rem)] overflow-y-auto ${wide ? 'w-88' : 'w-72'}`}
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}
