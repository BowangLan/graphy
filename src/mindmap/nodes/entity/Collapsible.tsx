import type { ReactNode } from 'react'
import { cn } from '../../../components/ui/cn'

type Props = { isOpen: boolean; className?: string; children: ReactNode }

/** Animates its content's height as it opens and closes. */
export function Collapsible({ isOpen, className, children }: Props) {
  return (
    <div
      aria-hidden={!isOpen}
      className={cn(
        'grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out motion-reduce:transition-none',
        isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        className,
      )}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  )
}
